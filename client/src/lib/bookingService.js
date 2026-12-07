import { collection, doc, runTransaction, serverTimestamp } from 'firebase/firestore'
import { db } from '@/firebase/config'

// Thrown when another player took one of the hours first
export class SlotTakenError extends Error {
  constructor() {
    super('Slot already booked')
    this.name = 'SlotTakenError'
  }
}

// One small document per booked hour. The id is fixed (turf + date + hour),
// so two people can never both own the same hour.
export function getSlotId(turfId, date, hour) {
  return `${turfId}_${date}_${hour}`
}

function getSlotRefs({ turfId, date, startHour, hours }) {
  return Array.from({ length: hours }, (_, index) => {
    const hour = startHour + index
    return { hour, ref: doc(db, 'slots', getSlotId(turfId, date, hour)) }
  })
}

// Creates the booking and its slot documents in one transaction.
// If any hour is already taken, nothing is saved and SlotTakenError is thrown.
export async function createBooking(booking) {
  const bookingRef = doc(collection(db, 'bookings'))
  const slots = getSlotRefs(booking)

  await runTransaction(db, async (transaction) => {
    // All reads must come before any write
    const existing = await Promise.all(slots.map(({ ref }) => transaction.get(ref)))
    if (existing.some((snapshot) => snapshot.exists())) {
      throw new SlotTakenError()
    }

    transaction.set(bookingRef, { ...booking, createdAt: serverTimestamp() })
    slots.forEach(({ hour, ref }) => {
      transaction.set(ref, {
        turfId: booking.turfId,
        date: booking.date,
        hour,
        bookingId: bookingRef.id,
        userId: booking.userId,
      })
    })
  })

  return bookingRef.id
}

// Marks the booking as cancelled and frees its slot documents.
// Bookings made before slot documents existed simply have none to delete.
export async function cancelBooking(booking) {
  const bookingRef = doc(db, 'bookings', booking.id)
  const slots = getSlotRefs(booking)

  await runTransaction(db, async (transaction) => {
    const existing = await Promise.all(slots.map(({ ref }) => transaction.get(ref)))

    transaction.update(bookingRef, { status: 'cancelled' })
    existing.forEach((snapshot) => {
      if (snapshot.exists()) transaction.delete(snapshot.ref)
    })
  })
}
