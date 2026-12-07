export function formatHour(hour) {
  const h = hour % 24
  const suffix = h >= 12 ? 'PM' : 'AM'
  const twelveHour = h % 12 === 0 ? 12 : h % 12
  return `${twelveHour}:00 ${suffix}`
}

export function formatTimeRange(startHour, hours) {
  return `${formatHour(startHour)} – ${formatHour(startHour + hours)}`
}

// A YYYY-MM-DD date, like "Thu, 10 Dec"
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
