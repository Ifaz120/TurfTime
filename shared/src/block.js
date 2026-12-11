import { CLOSING_HOUR, OPENING_HOUR } from './constants.js'
import { formatHour, formatTimeRange } from './format.js'
import { getChattogramInstant, getChattogramToday, isDateString } from './time.js'

export const BLOCK_REASON_MAX = 200

// Once its first hour has begun, a Block is history and can't be removed
export function hasBlockStarted({ date, startHour }, now = new Date()) {
  return getChattogramInstant(date, startHour) <= now
}

// Only hours still to come can be Blocked, so a new Block can always be removed
function hasHourStarted(date, hour, now) {
  return hasBlockStarted({ date, startHour: hour }, now)
}

function getHoursProblem({ date, startHour, hours, now }) {
  if (!Number.isInteger(hours) || hours < 1) return 'Block at least 1 whole hour.'
  if (!Number.isInteger(startHour) || startHour < OPENING_HOUR || startHour >= CLOSING_HOUR) {
    return `Pick a start time between ${formatHour(OPENING_HOUR)} and ${formatHour(CLOSING_HOUR - 1)}.`
  }
  if (startHour + hours > CLOSING_HOUR) {
    return `A ${hours}-hour Block from ${formatHour(startHour)} would go past midnight.`
  }
  for (let hour = startHour; hour < startHour + hours; hour++) {
    if (hasHourStarted(date, hour, now)) return `${formatTimeRange(hour, 1)} has already started.`
  }
  return ''
}

// Works out the hours a Block covers and whether an Admin can Block them, for the
// dashboard and the server alike. Returns { range: { startHour, hours }, problem }, where
// problem is '' when the Block can be made. Unlike a Booking, a Block can be any length
// within opening hours, on any date from today onward. `wholeDay` takes the place of
// startHour and hours: opening to midnight, or, today, the next hour to midnight.
export function checkBlockRange({ date, startHour, hours, wholeDay = false, now = new Date() }) {
  if (!isDateString(date) || date < getChattogramToday(now)) {
    return { range: null, problem: 'Pick a date from today onward.' }
  }

  if (wholeDay) {
    for (let hour = OPENING_HOUR; hour < CLOSING_HOUR; hour++) {
      if (!hasHourStarted(date, hour, now)) {
        return { range: { startHour: hour, hours: CLOSING_HOUR - hour }, problem: '' }
      }
    }
    return { range: null, problem: 'No hours are left to Block on this day.' }
  }

  return { range: { startHour, hours }, problem: getHoursProblem({ date, startHour, hours, now }) }
}

// Returns the message for an invalid Block reason, or '' when it's fine.
// Admins see the reason; Players never do.
export function getBlockReasonProblem(reason) {
  const text = typeof reason === 'string' ? reason.trim() : ''
  if (!text) return 'Give a reason for the Block.'
  if (text.length > BLOCK_REASON_MAX) return `Keep the reason to ${BLOCK_REASON_MAX} characters.`
  return ''
}
