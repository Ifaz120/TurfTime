import { describe, expect, it } from 'vitest'
import { countDays, getStatsRangeProblem } from '../src/index.js'

describe('countDays', () => {
  it('counts both ends of the range', () => {
    expect(countDays('2026-12-10', '2026-12-10')).toBe(1)
    expect(countDays('2026-12-10', '2026-12-16')).toBe(7)
  })

  it('counts across months and a leap day', () => {
    expect(countDays('2028-02-28', '2028-03-01')).toBe(3)
    expect(countDays('2026-01-01', '2026-12-31')).toBe(365)
  })
})

describe('getStatsRangeProblem', () => {
  it('allows one day up to 366 days', () => {
    expect(getStatsRangeProblem('2026-12-10', '2026-12-10')).toBe('')
    expect(getStatsRangeProblem('2027-01-01', '2028-01-01')).toBe('') // 366 days
  })

  it('refuses more than 366 days', () => {
    expect(getStatsRangeProblem('2027-01-01', '2028-01-02')).toBe('Pick a range of at most 366 days.')
  })

  it('refuses an end before the start', () => {
    expect(getStatsRangeProblem('2026-12-10', '2026-12-09')).toBe('The end date must not be before the start date.')
  })

  it('refuses dates that are missing or not real', () => {
    expect(getStatsRangeProblem(undefined, '2026-12-10')).toBe('Pick a start and an end date.')
    expect(getStatsRangeProblem('2026-12-10', '2026-02-30')).toBe('Pick a start and an end date.')
  })
})
