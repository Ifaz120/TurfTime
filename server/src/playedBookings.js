import { hasBookingEnded } from '@turftime/shared'

// A Player's Played Bookings: never cancelled, and the last Slot has ended by `now`.
// `filter` narrows them further, like { turfId }.
export async function findPlayedBookings(Booking, userId, now, filter = {}) {
  const bookings = await Booking.find({ ...filter, userId, status: { $ne: 'cancelled' } })
  return bookings.filter((booking) => hasBookingEnded(booking, now))
}
