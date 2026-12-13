import { describe, expect, it } from 'vitest'
import { formatChattogramDateTime, formatChattogramMonth, formatDuration } from '../src/index.js'

describe('formatChattogramDateTime', () => {
  it('shows an instant on the Chattogram clock, not the host clock', () => {
    // 05:00 UTC is 11 AM in Chattogram and midnight in New York
    expect(formatChattogramDateTime(new Date('2026-12-11T05:00:00Z'))).toBe('Fri 11 Dec, 11:00 AM')
  })

  it('moves to the next Chattogram date in the late UTC evening', () => {
    expect(formatChattogramDateTime(new Date('2026-12-10T20:00:00Z'))).toBe('Fri 11 Dec, 2:00 AM')
  })

  it('shows Chattogram midnight as 12:00 AM', () => {
    expect(formatChattogramDateTime(new Date('2026-12-10T18:00:00Z'))).toBe('Fri 11 Dec, 12:00 AM')
  })

  it('keeps the minutes', () => {
    expect(formatChattogramDateTime(new Date('2026-12-11T10:45:00Z'))).toBe('Fri 11 Dec, 4:45 PM')
  })
})

describe('formatDuration', () => {
  it.each([
    [(2 * 60 + 40) * 60_000, '2 h 40 min'],
    [3 * 60 * 60_000, '3 h'],
    [45 * 60_000, '45 min'],
    // Rounded up, so a few seconds never reads as "0 min"
    [30_000, '1 min'],
    [(59 * 60 + 30) * 1000, '1 h'],
  ])('formats %i ms as %s', (ms, text) => {
    expect(formatDuration(ms)).toBe(text)
  })
})

describe('formatChattogramMonth', () => {
  it('reads the month on the Chattogram calendar', () => {
    expect(formatChattogramMonth(new Date('2026-12-15T10:00:00Z'))).toBe('Dec 2026')
    // 20:00 UTC on 30 Nov is already 1 Dec in Chattogram
    expect(formatChattogramMonth(new Date('2026-11-30T20:00:00Z'))).toBe('Dec 2026')
  })
})
