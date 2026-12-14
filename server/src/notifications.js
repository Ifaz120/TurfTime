import { bookingCancelledEmail, bookingConfirmedEmail, bookingReminderEmail, paymentLateEmail } from './emailMessages.js'

// The emails a Booking can trigger
export const EMAIL_KINDS = { confirmed: 'confirmed', cancelled: 'cancelled', reminder: 'reminder', paymentLate: 'paymentLate' }

const BUILDERS = {
  [EMAIL_KINDS.confirmed]: bookingConfirmedEmail,
  [EMAIL_KINDS.cancelled]: bookingCancelledEmail,
  [EMAIL_KINDS.reminder]: bookingReminderEmail,
  [EMAIL_KINDS.paymentLate]: paymentLateEmail,
}

// Emails the Booking's account email, never the contact phone or name typed on it.
// Email is a courtesy: this never throws, and a failure is logged with the Booking id
// and not retried. Callers don't await it for the API response, so it never slows a request.
// Resolves to true if the email was handed to the sender.
export async function sendBookingEmail({ models: { Turf }, emailSender }, kind, booking) {
  if (!booking.userEmail) return false
  // A Pay-now Booking that was never paid was never confirmed, so there is nothing to cancel by email
  if (kind === EMAIL_KINDS.cancelled && booking.paymentMethod === 'online' && booking.paymentStatus === 'unpaid') {
    return false
  }
  try {
    const turf = await Turf.findById(booking.turfId)
    const { subject, text, html } = BUILDERS[kind](booking, turf)
    await emailSender.send({ to: booking.userEmail, subject, text, html })
    return true
  } catch (error) {
    console.error(`Could not send the ${kind} email for booking ${booking.id}:`, error)
    return false
  }
}
