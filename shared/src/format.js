import { CHATTOGRAM_UTC_OFFSET_HOURS } from './constants.js'
import { HOUR_MS } from './time.js'

function formatClock(hour, minute) {
  const h = hour % 24
  const suffix = h >= 12 ? 'PM' : 'AM'
  const twelveHour = h % 12 === 0 ? 12 : h % 12
  return `${twelveHour}:${String(minute).padStart(2, '0')} ${suffix}`
}

export function formatHour(hour) {
  return formatClock(hour, 0)
}

export function formatTimeRange(startHour, hours) {
  return `${formatHour(startHour)} – ${formatHour(startHour + hours)}`
}

// A YYYY-MM-DD date, like "Thu 10 Dec"
export function formatDate(dateString) {
  return new Date(`${dateString}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  })
}

export function formatTaka(amount) {
  return `৳${amount.toLocaleString('en-IN')}`
}

// An instant on the Chattogram clock, like "Fri 11 Dec, 11:00 AM" (ADR-0001)
export function formatChattogramDateTime(instant) {
  const wallClock = new Date(instant.getTime() + CHATTOGRAM_UTC_OFFSET_HOURS * HOUR_MS)
  const date = formatDate(wallClock.toISOString().slice(0, 10))
  return `${date}, ${formatClock(wallClock.getUTCHours(), wallClock.getUTCMinutes())}`
}

// A length of time, like "2 h 40 min", rounded up to the minute
export function formatDuration(ms) {
  const totalMinutes = Math.max(1, Math.ceil(ms / 60_000))
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} min`
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`
}

// The month an instant falls in on the Chattogram calendar, like "Dec 2026" (ADR-0001)
export function formatChattogramMonth(instant) {
  const wallClock = new Date(instant.getTime() + CHATTOGRAM_UTC_OFFSET_HOURS * HOUR_MS)
  return wallClock.toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })
}
