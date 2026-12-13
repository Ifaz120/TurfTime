import { describe, expect, it } from 'vitest'
import { getNearbyStartHours, getSearchProblem, getSearchStartHours } from '../src/search.js'

// 2026-12-10 14:20 in Chattogram
const now = new Date('2026-12-10T08:20:00Z')
const TOMORROW = '2026-12-11'

describe('getSearchProblem', () => {
  it('accepts a bookable range', () => {
    expect(getSearchProblem({ date: TOMORROW, startHour: 20, hours: 2, now })).toBe('')
  })

  it.each([
    ['a date in the past', { date: '2026-12-09', startHour: 20, hours: 1 }],
    ['a date beyond the window', { date: '2026-12-17', startHour: 20, hours: 1 }],
    ['a range past midnight', { date: TOMORROW, startHour: 23, hours: 2 }],
    ['a past hour today', { date: '2026-12-10', startHour: 12, hours: 1 }],
    ['four hours', { date: TOMORROW, startHour: 10, hours: 4 }],
    ['a start before opening', { date: TOMORROW, startHour: 5, hours: 1 }],
  ])('rejects %s', (_label, search) => {
    expect(getSearchProblem({ ...search, now })).not.toBe('')
  })
})

describe('getNearbyStartHours', () => {
  const base = { date: TOMORROW, hours: 2, now }

  it('offers the nearest hours first, the earlier one winning a tie', () => {
    expect(getNearbyStartHours({ ...base, startHour: 20, takenHours: [20, 21] })).toEqual([18, 22])
  })

  it('skips hours whose range touches a taken hour', () => {
    // 19 and 21 are taken, so 18 (18-19) and 19 (19-20) and 21 (21-22) all touch them
    expect(getNearbyStartHours({ ...base, startHour: 20, takenHours: [20, 21, 19] })).toEqual([22])
  })

  it('never offers a range that runs past midnight', () => {
    expect(getNearbyStartHours({ ...base, startHour: 22, takenHours: [22, 23] })).toEqual([20])
  })

  it('never offers past hours (the hour in progress can still be booked)', () => {
    const today = { date: '2026-12-10', hours: 1, now }
    expect(getNearbyStartHours({ ...today, startHour: 15, takenHours: [15] })).toEqual([14, 16])
  })

  it('is empty when nothing nearby is Open', () => {
    expect(getNearbyStartHours({ ...base, startHour: 10, takenHours: [8, 9, 10, 11, 12, 13] })).toEqual([])
  })
})

describe('getSearchStartHours', () => {
  it('leaves out past hours today and ranges past midnight', () => {
    const hours = getSearchStartHours({ date: '2026-12-10', hours: 3, now })
    expect(hours[0]).toBe(14)
    expect(hours.at(-1)).toBe(21)
  })
})
