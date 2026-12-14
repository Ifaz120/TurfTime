import { Router } from 'express'
import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import {
  calculatePrice,
  DAYS_TO_SHOW,
  getRangeProblem,
  isWithinBookingWindow,
  PAYMENT_HOLD_MINUTES,
  PAYMENT_METHODS,
  ROLES,
  SPORTS,
  validateBookingDetails,
} from '@turftime/shared'
import { requireAuth } from '../auth.js'
import { cancelBooking } from '../cancellation.js'
import { badRequest, conflict, HttpError, isDuplicateKey, notFound } from '../errors.js'
import { SLOT_KINDS } from '../models.js'
import { EMAIL_KINDS } from '../notifications.js'
import { releasePending } from '../payments.js'

function invalid(fields) {
  return badRequest('INVALID_BOOKING', Object.values(fields)[0], fields)
}

export function bookingsRouter({ models, verifyToken, now, hub, notify, gateway, paymentUrls, releaseHolds }) {
  const { Booking, Slot, Turf, User } = models
  const router = Router()
  router.use(requireAuth({ verifyToken, User }))

  // The caller's own Bookings only; the client sorts them into Upcoming, Past and Cancelled
  router.get('/mine', async (req, res) => {
    await releaseHolds()
    const bookings = await Booking.find({ userId: req.user.uid }).sort({ date: 1, startHour: 1 })
    res.json({ bookings })
  })

  // One of the caller's own Bookings: the payment result page asks this for the real state
  router.get('/:id', async (req, res) => {
    await releaseHolds()
    const booking = mongoose.isValidObjectId(req.params.id)
      ? await Booking.findOne({ _id: req.params.id, userId: req.user.uid })
      : null
    if (!booking) throw notFound('There is no such booking.')
    res.json({ booking })
  })

  router.post('/', async (req, res) => {
    const { turfId, sport, date, startHour, hours, name, phone, teamName, players } = req.body
    // Pay at the Turf unless the Player picked Pay now
    const payment = req.body.payment ?? PAYMENT_METHODS.venue
    const online = payment === PAYMENT_METHODS.online
    if (!Object.values(PAYMENT_METHODS).includes(payment)) {
      throw invalid({ payment: 'Pick Pay now or Pay at the Turf.' })
    }
    if (online && !gateway) {
      throw new HttpError(503, 'PAYMENTS_UNAVAILABLE', 'Online payment is not available right now. You can still pay at the Turf.')
    }
    // Expired holds are freed first, so their hours can be booked again right now
    await releaseHolds()
    const turf = await checkBooking(req.body)
    const currentTime = now()
    // Random, so the gateway callbacks that carry it can't be guessed. SSLCommerz allows 30 characters.
    const tranId = online ? `TT${randomBytes(12).toString('hex')}` : undefined

    // The Booking and its Slots are saved together or not at all. If another
    // Booking holds any of the hours, the unique Slot index rolls it all back.
    const booking = await saveBooking({ turfId, date, startHour, hours }, async (session) => {
      const [created] = await Booking.create(
        [
          {
            turfId,
            turfName: turf.name,
            sport,
            date,
            startHour,
            hours,
            totalPrice: calculatePrice(turf, startHour, hours).total,
            name: name.trim(),
            phone: phone.trim(),
            teamName: teamName.trim(),
            players: Number(players),
            userId: req.user.uid,
            userEmail: req.user.email,
            createdAt: currentTime, // the server's clock, so the Reminder rule can rely on it
            // Pay now holds the hours, unconfirmed, until it is paid or the hold runs out (ADR-0007)
            ...(online && {
              status: 'pending',
              paymentMethod: PAYMENT_METHODS.online,
              tranId,
              holdExpiresAt: new Date(currentTime.getTime() + PAYMENT_HOLD_MINUTES * 60_000),
            }),
          },
        ],
        { session },
      )
      const slots = Array.from({ length: hours }, (_, index) => ({
        turfId,
        date,
        hour: startHour + index,
        kind: SLOT_KINDS.booking,
        bookingId: created._id,
        userId: req.user.uid,
      }))
      await Slot.insertMany(slots, { session })
      return created
    })

    hub.publish(booking.turfId, booking.date)
    if (!online) {
      notify(EMAIL_KINDS.confirmed, booking)
      res.status(201).json({ booking })
      return
    }

    // Pay now: the Player goes to the gateway; the Booking is confirmed only when the server has
    // validated the payment (routes/payments.js)
    try {
      const session = await gateway.createSession({
        tranId,
        amount: booking.totalPrice,
        booking,
        urls: {
          success: `${paymentUrls.api}/api/payments/success`,
          fail: `${paymentUrls.api}/api/payments/fail`,
          cancel: `${paymentUrls.api}/api/payments/cancel`,
          ipn: `${paymentUrls.api}/api/payments/ipn`,
        },
      })
      res.status(201).json({ booking, paymentUrl: session.url })
    } catch (error) {
      console.error(`Could not start the payment for booking ${booking.id}:`, error)
      await releasePending({ models, now, hub }, { _id: booking._id }, 'The payment could not be started.')
      throw new HttpError(502, 'PAYMENT_GATEWAY_ERROR', 'We could not reach the payment gateway. Please try again, or pay at the Turf.')
    }
  })

  router.post('/:id/cancel', async (req, res) => {
    const cancelled = await cancelBooking(
      { models, now, hub },
      { id: req.params.id, filter: { userId: req.user.uid }, by: ROLES.player },
    )
    notify(EMAIL_KINDS.cancelled, cancelled)
    res.json({ booking: cancelled })
  })

  // Returns the Turf if the Booking can be made, otherwise throws 400 with field messages.
  // Every check uses the server's clock, never a time sent by the client.
  async function checkBooking({ turfId, sport, date, startHour, hours, ...details }) {
    const turf = typeof turfId === 'string' ? await Turf.findOne({ _id: turfId, active: true }) : null
    if (!turf) throw invalid({ turfId: 'This turf is not taking bookings.' })

    if (!SPORTS.includes(sport)) throw invalid({ sport: `Pick ${SPORTS.join(' or ')}.` })
    if (!turf.sports.includes(sport)) {
      throw invalid({ sport: `${turf.name} does not offer ${sport}.` })
    }

    const detailErrors = validateBookingDetails(details, sport)
    if (Object.keys(detailErrors).length > 0) throw invalid(detailErrors)

    const currentTime = now()
    if (!isWithinBookingWindow(date, currentTime)) {
      throw invalid({ date: `Pick a date from today to ${DAYS_TO_SHOW - 1} days ahead.` })
    }

    const rangeProblem = getRangeProblem({ date, startHour, hours, now: currentTime })
    if (rangeProblem) throw invalid({ slot: rangeProblem })

    return turf
  }

  async function saveBooking({ turfId, date, startHour, hours }, work) {
    try {
      return await Booking.db.transaction(work)
    } catch (error) {
      if (!isDuplicateKey(error)) throw error
      // A Blocked hour is Unavailable to Players: say so, without saying why
      const blocked = await Slot.exists({
        turfId,
        date,
        hour: { $gte: startHour, $lt: startHour + hours },
        kind: SLOT_KINDS.block,
      })
      throw conflict(
        'SLOT_TAKEN',
        blocked
          ? 'That time is unavailable. Please pick another slot.'
          : 'Someone just booked that time. Please pick another slot.',
      )
    }
  }

  return router
}
