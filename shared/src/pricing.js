import { PEAK_START_HOUR } from './constants.js'

export function isPeakHour(hour) {
  return hour >= PEAK_START_HOUR
}

// Each Slot is charged the Turf's day or peak rate
export function calculatePrice(turf, startHour, hours) {
  const breakdown = []
  for (let hour = startHour; hour < startHour + hours; hour++) {
    const isPeak = isPeakHour(hour)
    breakdown.push({ hour, isPeak, price: isPeak ? turf.peakRate : turf.dayRate })
  }
  const total = breakdown.reduce((sum, item) => sum + item.price, 0)
  return { breakdown, total }
}
