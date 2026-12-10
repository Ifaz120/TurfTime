import { Router } from 'express'
import mongoose from 'mongoose'
import {
  calculatePrice,
  canPlayerCancel,
  CANCELLATION_CUTOFF_HOURS,
  DAYS_TO_SHOW,
  getRangeProblem,
  isWithinBookingWindow,
  SPORTS,
  validateBookingDetails,
} from '@turftime/shared'
import { requireAuth } from '../auth.js'
import { badRequest, conflict, forbidden, notFound } from '../errors.js'

const DUPLICATE_KEY = 11000

function invalid(fields) {
  return badRequest('INVALID_BOOKING', Object.values(fields)[0], fields)
}

export function bookingsRouter({ models, verifyToken, now, hub }) {
  const { Booking, Slot, Turf, User } = models
  const router = Router()
  router.use(requireAuth({ verifyToken, User }))

  // The caller's own Bookings only; the client sorts them into Upcoming, Past and Cancelled
  router.get('/mine', async (req, res) => {
    const bookings = await Booking.find({ userId: req.user.uid }).sort({ date: 1, startHour: 1 })
    res.json({ bookings })
  })

  router.post('/', async (req, res) => {
    const { turfId, sport, date, startHour, hours, name, phone, teamName, players } = req.body
    const turf = await checkBooking(req.body)

    // The Booking and its Slots are saved together or not at all. If another
    // Booking holds any of the hours, the unique Slot index rolls it all back.
    const booking = await saveBooking(async (session) => {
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
          },
        ],
        { session },
      )
      const slots = Array.from({ length: hours }, (_, index) => ({
        turfId,
        date,
        hour: startHour + index,
        kind: 'booking',
        bookingId: created._id,
        userId: req.user.uid,
      }))
      await Slot.insertMany(slots, { session })
      return created
    })

    hub.publish(booking.turfId, booking.date)
    res.status(201).json({ booking })
  })

  router.post('/:id/cancel', async (req, res) => {
    const cancelled = await Booking.db.transaction(async (session) => {
      // Someone else's Booking is "not found" too, so the API doesn't reveal that it exists
      const booking = mongoose.isValidObjectId(req.params.id)
        ? await Booking.findOne({ _id: req.params.id, userId: req.user.uid }).session(session)
        : null
      if (!booking) throw notFound('There is no such booking.')
      if (booking.status === 'cancelled') {
        throw conflict('ALREADY_CANCELLED', 'This booking is already cancelled.')
      }
      // Judged by the server's clock only; this also covers Bookings that have started or ended
      if (!canPlayerCancel(booking, now())) {
        throw forbidden(
          'CANCELLATION_CLOSED',
          `Cancellation closed: a booking can only be cancelled up to ${CANCELLATION_CUTOFF_HOURS} hours before it starts.`,
        )
      }
      booking.status = 'cancelled'
      booking.cancelledBy = 'player'
      booking.cancelledAt = now()
      await booking.save({ session })
      // Frees the hours for other Players; the Booking itself is kept as history
      await Slot.deleteMany({ bookingId: booking._id }, { session })
      return booking
    })

    hub.publish(cancelled.turfId, cancelled.date)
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

  async function saveBooking(work) {
    try {
      return await Booking.db.transaction(work)
    } catch (error) {
      if (error.code === DUPLICATE_KEY) {
        throw conflict('SLOT_TAKEN', 'Someone just booked that time. Please pick another slot.')
      }
      throw error
    }
  }

  return router
}
