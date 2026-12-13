import { Router } from 'express'
import { getCancellationReasonProblem, isDateString } from '@turftime/shared'
import { cancelBooking } from '../cancellation.js'
import { badRequest } from '../errors.js'
import { EMAIL_KINDS } from '../notifications.js'
import { scopeFilter } from '../scope.js'

// /api/admin/bookings, mounted behind the dashboard gate in admin.js
export function adminBookingsRouter({ models, now, hub, notify }) {
  const { Booking } = models
  const router = Router()

  // The day's schedule: every Booking on a date, any status, past dates too,
  // with the Player's contact details. Optionally one Turf only.
  router.get('/', async (req, res) => {
    const { date, turfId } = req.query
    if (!isDateString(date)) throw badRequest('INVALID_DATE', 'Pick a date.')

    const filter = { date, ...scopeFilter(req, turfId) }
    // By Turf id, not the name saved on each Booking: a renamed Turf's Bookings stay together
    const bookings = await Booking.find(filter).sort({ turfId: 1, startHour: 1 })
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

  return router
}
