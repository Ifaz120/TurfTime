import { describe, expect, it } from 'vitest'
import { getRangeProblem } from '../src/index.js'

// 14:20 in Chattogram on 2026-12-10
const now = new Date('2026-12-10T08:20:00Z')
const base = { date: '2026-12-10', startHour: 16, hours: 2, bookedHours: [], now }

describe('getRangeProblem', () => {
  it('has no problem for Open Slots later today', () => {
    expect(getRangeProblem(base)).toBe('')
  })

  it('allows booking the Slot in progress', () => {
    expect(getRangeProblem({ ...base, startHour: 14, hours: 1 })).toBe('')
  })

  it('refuses a Booking that would run past midnight', () => {
    expect(getRangeProblem({ ...base, startHour: 22, hours: 3 })).toBe(
      'A 3-hour booking from 10:00 PM would go past midnight.',
    )
  })

  it('allows a Booking that ends exactly at midnight', () => {
    expect(getRangeProblem({ ...base, startHour: 22, hours: 2 })).toBe('')
  })

  it('refuses a range that includes a Past Slot', () => {
    expect(getRangeProblem({ ...base, startHour: 13, hours: 2 })).toBe(
      '1:00 PM – 2:00 PM has already passed.',
    )
  })

  it('refuses a range that includes a booked hour', () => {
    expect(getRangeProblem({ ...base, bookedHours: [17] })).toBe(
      '5:00 PM – 6:00 PM is already booked.',
    )
  })

  it('refuses a range that includes an Unavailable hour', () => {
    expect(getRangeProblem({ ...base, unavailableHours: [17] })).toBe('5:00 PM – 6:00 PM is unavailable.')
  })

  it('refuses fewer than 1 or more than 3 hours', () => {
    expect(getRangeProblem({ ...base, hours: 0 })).toBe('Book between 1 and 3 hours.')
    expect(getRangeProblem({ ...base, hours: 4 })).toBe('Book between 1 and 3 hours.')
    expect(getRangeProblem({ ...base, hours: 1.5 })).toBe('Book between 1 and 3 hours.')
  })

  it('refuses a start before opening or at closing', () => {
    expect(getRangeProblem({ ...base, startHour: 5, hours: 1 })).toBe(
      'Pick a start time between 6:00 AM and 11:00 PM.',
    )
    expect(getRangeProblem({ ...base, startHour: 24, hours: 1 })).toBe(
      'Pick a start time between 6:00 AM and 11:00 PM.',
    )
  })

  it('judges Past Slots in Chattogram time', () => {
    // 00:30 on 2026-12-11 in Chattogram, still the 10th on the host
    const afterMidnight = new Date('2026-12-10T18:30:00Z')
    expect(getRangeProblem({ ...base, startHour: 23, hours: 1, now: afterMidnight })).toBe(
      '11:00 PM – 12:00 AM has already passed.',
    )
  })
})
