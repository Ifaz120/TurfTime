import { CLOSING_HOUR, OPENING_HOUR } from './constants.js'
import { countDays, isDateString } from './time.js'

// The longest range the Admin totals cover: a year, leap years included
export const STATS_MAX_DAYS = 366

// Each Turf is open from opening to midnight every day, so 18 hours
export const OPEN_HOURS_PER_DAY = CLOSING_HOUR - OPENING_HOUR

// Returns '' if the totals can be worked out from `from` to `to` (both counted), otherwise the reason
export function getStatsRangeProblem(from, to) {
  if (!isDateString(from) || !isDateString(to)) return 'Pick a start and an end date.'
  if (to < from) return 'The end date must not be before the start date.'
  if (countDays(from, to) > STATS_MAX_DAYS) return `Pick a range of at most ${STATS_MAX_DAYS} days.`
  return ''
}
