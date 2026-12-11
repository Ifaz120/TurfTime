import { CLOSING_HOUR, MAX_BOOKING_HOURS, MIN_BOOKING_HOURS, OPENING_HOUR } from './constants.js'
import { formatHour, formatTimeRange } from './format.js'
import { isPastSlot } from './time.js'

// Returns '' if the range can be booked, otherwise the reason.
// Unavailable hours are the Blocked ones, as Players see them.
export function getRangeProblem({ date, startHour, hours, bookedHours = [], unavailableHours = [], now = new Date() }) {
  if (!Number.isInteger(hours) || hours < MIN_BOOKING_HOURS || hours > MAX_BOOKING_HOURS) {
    return `Book between ${MIN_BOOKING_HOURS} and ${MAX_BOOKING_HOURS} hours.`
  }
  if (!Number.isInteger(startHour) || startHour < OPENING_HOUR || startHour >= CLOSING_HOUR) {
    return `Pick a start time between ${formatHour(OPENING_HOUR)} and ${formatHour(CLOSING_HOUR - 1)}.`
  }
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
    if (unavailableHours.includes(hour)) {
      return `${formatTimeRange(hour, 1)} is unavailable.`
    }
  }
  return ''
}
