import {
  CANCELLATION_CUTOFF_HOURS,
  CHATTOGRAM_UTC_OFFSET_HOURS,
  DAYS_TO_SHOW,
} from './constants.js'

export const HOUR_MS = 60 * 60 * 1000
const OFFSET_MS = CHATTOGRAM_UTC_OFFSET_HOURS * HOUR_MS

// A Date whose UTC fields read as the Chattogram wall clock at `instant`.
// Only ever read it with getUTC* methods.
function chattogramWallClock(instant) {
  return new Date(instant.getTime() + OFFSET_MS)
}

function toDateString(wallClock) {
  return wallClock.toISOString().slice(0, 10)
}

// Today's date in Chattogram, as YYYY-MM-DD
export function getChattogramToday(now = new Date()) {
  return toDateString(chattogramWallClock(now))
}

// The instant a given hour begins on a Chattogram date (hour 24 is the next midnight)
export function getChattogramInstant(dateString, hour) {
  const [year, month, day] = dateString.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day, hour) - OFFSET_MS)
}

export function getBookingStart({ date, startHour }) {
  return getChattogramInstant(date, startHour)
}

export function getBookingEnd({ date, startHour, hours }) {
  return getChattogramInstant(date, startHour + hours)
}

export function getCancellationCutoff(booking) {
  return new Date(getBookingStart(booking).getTime() - CANCELLATION_CUTOFF_HOURS * HOUR_MS)
}

// A Player can cancel only strictly before the Cancellation cutoff
export function canPlayerCancel(booking, now = new Date()) {
  return now < getCancellationCutoff(booking)
}

// From Start on, a Booking is history: no one can cancel it
export function hasBookingStarted(booking, now = new Date()) {
  return getBookingStart(booking) <= now
}

// An Admin can cancel past the Cancellation cutoff, but not once the Booking has started
export function canAdminCancel(booking, now = new Date()) {
  return !hasBookingStarted(booking, now)
}

export function hasBookingEnded(booking, now = new Date()) {
  return getBookingEnd(booking) <= now
}

// A Slot is past once its hour has ended; the Slot in progress can still be booked
export function isPastSlot(dateString, hour, now = new Date()) {
  return getChattogramInstant(dateString, hour + 1) <= now
}

// Midnight UTC on a YYYY-MM-DD date, in milliseconds, for counting whole days
function toUtcMidnight(dateString, plusDays = 0) {
  const [year, month, day] = dateString.split('-').map(Number)
  return Date.UTC(year, month - 1, day + plusDays)
}

// Adds whole days to a YYYY-MM-DD date
export function addDays(dateString, days) {
  return toDateString(new Date(toUtcMidnight(dateString, days)))
}

// The number of days from one YYYY-MM-DD date to another, counting both
export function countDays(fromDate, toDate) {
  return Math.round((toUtcMidnight(toDate) - toUtcMidnight(fromDate)) / (24 * HOUR_MS)) + 1
}

// True only for a real calendar date written as YYYY-MM-DD
export function isDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  return addDays(value, 0) === value
}

// The bookable dates: today in Chattogram and the days after it
export function getNext7Days(now = new Date()) {
  const today = getChattogramToday(now)
  return Array.from({ length: DAYS_TO_SHOW }, (_, index) => {
    const value = addDays(today, index)
    const date = new Date(`${value}T00:00:00Z`)
    return {
      value,
      weekday:
        index === 0
          ? 'Today'
          : date.toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }),
      day: date.getUTCDate(),
      month: date.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }),
    }
  })
}

export function isWithinBookingWindow(dateString, now = new Date()) {
  if (!isDateString(dateString)) return false
  const today = getChattogramToday(now)
  return dateString >= today && dateString <= addDays(today, DAYS_TO_SHOW - 1)
}
