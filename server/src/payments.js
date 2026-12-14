import { PAYMENT_STATES } from '@turftime/shared'
import { EMAIL_KINDS } from './notifications.js'

// Everything that moves a Booking between Pending, confirmed, cancelled and paid (ADR-0007).
// Only our server decides a payment is real, by asking the gateway itself (never trusting a redirect),
// and every step is safe to repeat: the gateway may call us twice, or the browser and the IPN may race.

const CURRENCY = 'BDT'
const TOLERANCE = 0.01

// Cancels a Pending Booking and frees its Slots at once. `filter` picks the Booking
// (like { tranId } or { _id }). Resolves to the released Booking, or null if none matched
// (it was already paid, cancelled or released, so repeating this is harmless).
export async function releasePending({ models: { Booking, Slot }, now, hub }, filter, reason) {
  const released = await Booking.db.transaction(async (session) => {
    const booking = await Booking.findOne({ ...filter, status: 'pending' }).session(session)
    if (!booking) return null
    booking.status = 'cancelled'
    booking.cancelledBy = 'system'
    booking.cancelledAt = now()
    booking.cancellationReason = reason
    booking.holdExpiresAt = undefined
    await booking.save({ session })
    await Slot.deleteMany({ bookingId: booking._id }, { session })
    return booking
  })
  if (released) hub.publish(released.turfId, released.date)
  return released
}

// Frees every Pending Booking whose 10-minute hold has run out. Called lazily before reads
// that depend on Slots, by a timer, and by the scheduled job. Resolves to how many were freed.
export async function releaseExpiredHolds(deps) {
  const expired = await deps.models.Booking.find(
    { status: 'pending', holdExpiresAt: { $lte: deps.now() } },
    { _id: 1 },
  )
  let freed = 0
  for (const { _id } of expired) {
    if (await releasePending(deps, { _id }, 'Payment was not completed in time.')) freed += 1
  }
  return freed
}

// A payment we can't turn into a confirmed Booking: the money is with the gateway, so the Booking
// becomes Refund due and the Player is told. Only the first call does anything.
async function settleAsRefundDue(deps, booking, { valId, result, note }) {
  const { models: { Booking }, now, notify } = deps
  const settled = await Booking.findOneAndUpdate(
    { _id: booking._id, paymentStatus: PAYMENT_STATES.unpaid },
    {
      $set: {
        paymentStatus: PAYMENT_STATES.refundDue,
        paidAt: now(),
        paidAmount: result.amount,
        valId,
        bankTranId: result.bankTranId,
        refundNote: note,
      },
      $unset: { holdExpiresAt: '' },
    },
    { returnDocument: 'after' },
  )
  if (!settled) return { outcome: 'already', booking: await Booking.findById(booking._id) }

  // Still holding hours that nobody can now be sold: free them
  await releasePending(deps, { _id: booking._id }, 'Payment could not be accepted.')
  const final = await Booking.findById(booking._id)
  notify(EMAIL_KINDS.paymentLate, final)
  return { outcome: 'refund_due', booking: final }
}

// Asks the gateway whether `valId` is a real payment for the Booking with `tranId`, and if it is
// (right Booking, right amount, right currency) confirms the Booking. Outcomes:
//   confirmed  paid in time; the Booking is now confirmed
//   refund_due paid, but too late or flagged risky; money is with the gateway, a refund is due
//   already    nothing to do: this payment was handled before
//   rejected   the gateway does not vouch for this payment
//   unknown    no Booking has this tranId
//   error      the gateway could not be asked; the Booking is left as it is for a retry (the IPN)
export async function confirmPayment(deps, { tranId, valId }) {
  const { models: { Booking }, gateway, now, notify } = deps
  const booking = typeof tranId === 'string' && tranId ? await Booking.findOne({ tranId }) : null
  if (!booking) return { outcome: 'unknown' }
  if (booking.paymentStatus !== PAYMENT_STATES.unpaid) return { outcome: 'already', booking }
  if (typeof valId !== 'string' || !valId) return { outcome: 'rejected', booking }

  let result
  try {
    result = await gateway.validate({ valId })
  } catch (error) {
    console.error(`Could not validate the payment for booking ${booking.id}:`, error)
    return { outcome: 'error', booking }
  }
  const matches =
    result.valid &&
    result.tranId === tranId &&
    result.currency === CURRENCY &&
    Math.abs(result.amount - booking.totalPrice) <= TOLERANCE
  if (!matches) return { outcome: 'rejected', booking }

  // The gateway marks a payment it finds suspicious with risk level 1: don't hand out hours for it
  if (result.riskLevel === 1) {
    return settleAsRefundDue(deps, booking, {
      valId,
      result,
      note: 'The gateway flagged this payment as risky, so the Booking was not confirmed.',
    })
  }

  const at = now()
  const confirmed = await Booking.findOneAndUpdate(
    { _id: booking._id, status: 'pending', paymentStatus: PAYMENT_STATES.unpaid, holdExpiresAt: { $gt: at } },
    {
      $set: {
        status: 'confirmed',
        paymentStatus: PAYMENT_STATES.paid,
        paidAt: at,
        paidAmount: result.amount,
        valId,
        bankTranId: result.bankTranId,
      },
      $unset: { holdExpiresAt: '' },
    },
    { returnDocument: 'after' },
  )
  if (confirmed) {
    notify(EMAIL_KINDS.confirmed, confirmed)
    return { outcome: 'confirmed', booking: confirmed }
  }
  // Cancelled by the Player, or the hold ran out: the hours may be gone, so we don't confirm
  return settleAsRefundDue(deps, booking, {
    valId,
    result,
    note: 'The payment arrived after the hours were released.',
  })
}
