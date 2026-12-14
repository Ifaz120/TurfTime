import { Router } from 'express'
import { getCancellationReasonProblem, isDateString, PAYMENT_STATES, ROLES } from '@turftime/shared'
import { cancelBooking } from '../cancellation.js'
import mongoose from 'mongoose'
import { requireRole } from '../auth.js'
import { badRequest, conflict, notFound } from '../errors.js'
import { EMAIL_KINDS } from '../notifications.js'
import { scopeFilter } from '../scope.js'

// /api/admin/bookings, mounted behind the dashboard gate in admin.js
export function adminBookingsRouter({ models, now, hub, notify, releaseHolds }) {
  const { Booking } = models
  const router = Router()

  // The day's schedule: every Booking on a date, any status, past dates too,
  // with the Player's contact details. Optionally one Turf only.
  router.get('/', async (req, res) => {
    const { date, turfId } = req.query
    if (!isDateString(date)) throw badRequest('INVALID_DATE', 'Pick a date.')

    await releaseHolds()
    const filter = { date, ...scopeFilter(req, turfId) }
    // By Turf id, not the name saved on each Booking: a renamed Turf's Bookings stay together
    const bookings = await Booking.find(filter).sort({ turfId: 1, startHour: 1 })
    res.json({ bookings })
  })

  // Every Booking whose payment is waiting to be refunded by hand, oldest first. Admin only.
  router.get('/refunds', requireRole(ROLES.admin), async (_req, res) => {
    const bookings = await Booking.find({ paymentStatus: PAYMENT_STATES.refundDue }).sort({ paidAt: 1 })
    res.json({ bookings })
  })

  // A Booking on a Turf the caller manages, up to its Start and past the Cancellation cutoff, with a reason
  router.post('/:id/cancel', async (req, res) => {
    const reason = req.body?.reason
    const problem = getCancellationReasonProblem(reason)
    if (problem) throw badRequest('INVALID_REASON', problem, { reason: problem })

    // Trimmed here, once: the client sends the reason as typed
    const cancelled = await cancelBooking(
      { models, now, hub },
      // A Booking on another owner's Turf is "not found"
      { id: req.params.id, filter: scopeFilter(req), by: req.user.role, reason: reason.trim() },
    )
    notify(EMAIL_KINDS.cancelled, cancelled)
    res.json({ booking: cancelled })
  })

  // Only an Admin records that a refund was paid back by hand in the gateway's merchant panel
  router.post('/:id/refunded', requireRole(ROLES.admin), async (req, res) => {
    const id = req.params.id
    const booking = mongoose.isValidObjectId(id)
      ? await Booking.findOneAndUpdate(
          { _id: id, paymentStatus: PAYMENT_STATES.refundDue },
          { $set: { paymentStatus: PAYMENT_STATES.refunded, refundedAt: now(), refundedBy: req.user.uid } },
          { returnDocument: 'after' },
        )
      : null
    if (!booking) {
      const existing = mongoose.isValidObjectId(id) ? await Booking.exists({ _id: id }) : null
      if (!existing) throw notFound('There is no such booking.')
      throw conflict('NO_REFUND_DUE', 'No refund is due on this booking.')
    }
    res.json({ booking })
  })

  return router
}
