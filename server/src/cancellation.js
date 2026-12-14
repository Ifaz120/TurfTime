import { canAdminCancel, PAYMENT_STATES, canPlayerCancel, CANCELLATION_CUTOFF_HOURS, ROLES } from '@turftime/shared'
import mongoose from 'mongoose'
import { conflict, forbidden, notFound } from './errors.js'

// What each kind of Cancellation is allowed: a Player up to the Cancellation cutoff,
// a Turf owner or an Admin up to Start. Either way, history stays fixed once a Booking has started.
// `by` is the role of whoever cancels, so it's also what cancelledBy records.
// A Turf owner or an Admin: up to Start, past the Cancellation cutoff
function staffMayCancel(booking, now) {
  if (!canAdminCancel(booking, now)) {
    throw forbidden('BOOKING_STARTED', 'This booking has already started, so it can no longer be cancelled.')
  }
}

const RULES = {
  [ROLES.player]: (booking, now) => {
    if (!canPlayerCancel(booking, now)) {
      throw forbidden(
        'CANCELLATION_CLOSED',
        `Cancellation closed: a booking can only be cancelled up to ${CANCELLATION_CUTOFF_HOURS} hours before it starts.`,
      )
    }
  },
  [ROLES.owner]: staffMayCancel,
  [ROLES.admin]: staffMayCancel,
}

// Cancels one Booking in a transaction: marks it cancelled, keeps it as history and
// deletes its Slots so the hours are Open again, then tells open slot grids.
// An Admin or Turf owner always passes the Cancellation reason (checked by the route); a Player never does.
// `filter` narrows which Booking may be cancelled (a Player only their own);
// anything outside it is "not found", so the API doesn't reveal that it exists.
export async function cancelBooking({ models: { Booking, Slot }, now, hub }, { id, filter = {}, by, reason }) {
  const cancelled = await Booking.db.transaction(async (session) => {
    const booking = mongoose.isValidObjectId(id) ? await Booking.findOne({ ...filter, _id: id }).session(session) : null
    if (!booking) throw notFound('There is no such booking.')
    if (booking.status === 'cancelled') {
      throw conflict('ALREADY_CANCELLED', 'This booking is already cancelled.')
    }
    const at = now()
    // Awaiting payment: nothing was confirmed or paid, so a Player may drop it at any time.
    // Staff can't cancel it; it frees itself when the hold runs out.
    if (booking.status === 'pending') {
      if (by !== ROLES.player) {
        throw conflict('AWAITING_PAYMENT', 'This booking is awaiting payment. It frees its hours by itself if it is not paid.')
      }
    } else {
      RULES[by](booking, at)
    }

    booking.status = 'cancelled'
    booking.cancelledBy = by
    booking.cancelledAt = at
    if (reason) booking.cancellationReason = reason
    booking.holdExpiresAt = undefined
    // A paid Booking's money is with the gateway: a refund is now due (ADR-0007)
    if (booking.paymentStatus === PAYMENT_STATES.paid) booking.paymentStatus = PAYMENT_STATES.refundDue
    await booking.save({ session })
    await Slot.deleteMany({ bookingId: booking._id }, { session })
    return booking
  })

  hub.publish(cancelled.turfId, cancelled.date)
  return cancelled
}
