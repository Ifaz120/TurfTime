// Chattogram time is UTC+6 all year, with no daylight saving (ADR-0001)
export const CHATTOGRAM_UTC_OFFSET_HOURS = 6

export const OPENING_HOUR = 6
export const CLOSING_HOUR = 24
export const PEAK_START_HOUR = 18
export const DAYS_TO_SHOW = 7
export const CANCELLATION_CUTOFF_HOURS = 6
export const MIN_BOOKING_HOURS = 1
export const MAX_BOOKING_HOURS = 3

export const SLOT_HOURS = Array.from(
  { length: CLOSING_HOUR - OPENING_HOUR },
  (_, index) => OPENING_HOUR + index,
)
