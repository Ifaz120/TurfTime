import { DAYS_TO_SHOW } from './constants.js'
import { getRangeProblem } from './range.js'
import { isWithinBookingWindow } from './time.js'

// How far from the wanted start time a search looks for another Open one
export const NEARBY_HOURS = 2
export const MAX_ALTERNATIVES = 2

// Returns '' if a "when do you want to play?" search is valid, otherwise the reason.
// A search is valid when the range could be booked on an empty Turf.
export function getSearchProblem({ date, startHour, hours, now = new Date() }) {
  if (!isWithinBookingWindow(date, now)) {
    return `Pick a date from today to ${DAYS_TO_SHOW - 1} days ahead.`
  }
  return getRangeProblem({ date, startHour, hours, now })
}

// True when every hour of the range is Open: not booked, not Blocked, not past, inside opening hours
export function isRangeOpen({ date, startHour, hours, takenHours, now = new Date() }) {
  return getRangeProblem({ date, startHour, hours, bookedHours: takenHours, now }) === ''
}

// Up to two other start hours within 2 hours of the wanted one where the whole Booking fits.
// Nearest first; the earlier hour wins a tie. `takenHours` are the booked and Blocked hours.
export function getNearbyStartHours({ date, startHour, hours, takenHours, now = new Date() }) {
  const offsets = []
  for (let distance = 1; distance <= NEARBY_HOURS; distance++) offsets.push(-distance, distance)
  return offsets
    .map((offset) => startHour + offset)
    .filter((hour) => isRangeOpen({ date, startHour: hour, hours, takenHours, now }))
    .slice(0, MAX_ALTERNATIVES)
}

// The start hours a search can offer for a date and number of hours: no past hours,
// nothing that runs past midnight
export function getSearchStartHours({ date, hours, now = new Date() }) {
  return Array.from({ length: 24 }, (_, hour) => hour).filter(
    (hour) => getRangeProblem({ date, startHour: hour, hours, now }) === '',
  )
}
