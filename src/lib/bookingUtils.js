export const OPENING_HOUR = 6
export const CLOSING_HOUR = 24
export const PEAK_START_HOUR = 18
export const DAYS_TO_SHOW = 7

export const SLOT_HOURS = Array.from(
  { length: CLOSING_HOUR - OPENING_HOUR },
  (_, index) => OPENING_HOUR + index,
)

export function formatHour(hour) {
  const h = hour % 24
  const suffix = h >= 12 ? 'PM' : 'AM'
  const twelveHour = h % 12 === 0 ? 12 : h % 12
  return `${twelveHour}:00 ${suffix}`
}

export function formatTimeRange(startHour, hours) {
  return `${formatHour(startHour)} – ${formatHour(startHour + hours)}`
}

// Local date, because toISOString() uses UTC
export function toDateString(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function formatDate(dateString) {
  const [year, month, day] = dateString.split('-').map(Number)
  return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

export function getNext7Days(today = new Date()) {
  return Array.from({ length: DAYS_TO_SHOW }, (_, index) => {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + index)
    return {
      value: toDateString(date),
      weekday: index === 0 ? 'Today' : date.toLocaleDateString('en-GB', { weekday: 'short' }),
      day: date.getDate(),
      month: date.toLocaleDateString('en-GB', { month: 'short' }),
    }
  })
}

export function isPastSlot(dateString, hour, now = new Date()) {
  const today = toDateString(now)
  if (dateString < today) return true
  return dateString === today && hour < now.getHours()
}

export function isPeakHour(hour) {
  return hour >= PEAK_START_HOUR
}

export function calculatePrice(turf, startHour, hours) {
  const breakdown = []
  for (let hour = startHour; hour < startHour + hours; hour++) {
    const isPeak = isPeakHour(hour)
    breakdown.push({ hour, isPeak, price: isPeak ? turf.peakRate : turf.dayRate })
  }
  const total = breakdown.reduce((sum, item) => sum + item.price, 0)
  return { breakdown, total }
}

export function formatTaka(amount) {
  return `৳${amount.toLocaleString('en-IN')}`
}

export function getBookedHours(bookings) {
  return bookings.flatMap((booking) =>
    Array.from({ length: booking.hours }, (_, index) => booking.startHour + index),
  )
}

// Returns '' if the range can be booked, otherwise the reason
export function getRangeProblem({ date, startHour, hours, bookedHours, now = new Date() }) {
  if (startHour + hours > CLOSING_HOUR) {
    return `A ${hours}-hour booking from ${formatHour(startHour)} would go past midnight.`
  }
  for (let hour = startHour; hour < startHour + hours; hour++) {
    if (isPastSlot(date, hour, now)) {
      return `${formatTimeRange(hour, 1)} has already passed.`
    }
    if (bookedHours.includes(hour)) {
      return `${formatTimeRange(hour, 1)} is already booked.`
    }
  }
  return ''
}

export function hasBookingEnded(booking, now = new Date()) {
  const [year, month, day] = booking.date.split('-').map(Number)
  const end = new Date(year, month - 1, day, booking.startHour + booking.hours)
  return end <= now
}
