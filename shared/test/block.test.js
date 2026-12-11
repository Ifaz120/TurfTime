import { describe, expect, it } from 'vitest'
import { checkBlockRange, getBlockReasonProblem } from '../src/index.js'

// 14:20 in Chattogram on 2026-12-10
const now = new Date('2026-12-10T08:20:00Z')
const base = { date: '2026-12-10', startHour: 16, hours: 2, now }

// The problem with a Block's hours, or '' when it can be made
function problem(block) {
  return checkBlockRange(block).problem
}

describe('checkBlockRange for some hours', () => {
  it('has no problem for hours later today, and keeps them', () => {
    expect(checkBlockRange(base)).toEqual({ range: { startHour: 16, hours: 2 }, problem: '' })
  })

  it('refuses the hour in progress, so a new Block has never started', () => {
    expect(problem({ ...base, startHour: 14, hours: 2 })).toBe('2:00 PM – 3:00 PM has already started.')
  })

  it('allows the next hour', () => {
    expect(problem({ ...base, startHour: 15, hours: 1 })).toBe('')
  })

  it('allows any date from today onward, past the 7-day booking window', () => {
    expect(problem({ ...base, date: '2027-03-01' })).toBe('')
  })

  it('allows a range up to closing, longer than a Booking can be', () => {
    expect(problem({ ...base, startHour: 15, hours: 9 })).toBe('')
  })

  it('refuses a range with a past hour', () => {
    expect(problem({ ...base, startHour: 13, hours: 2 })).toBe('1:00 PM – 2:00 PM has already started.')
  })

  it('refuses a past date or one that is not a real date', () => {
    expect(problem({ ...base, date: '2026-12-09' })).toBe('Pick a date from today onward.')
    expect(problem({ ...base, date: '2026-02-30' })).toBe('Pick a date from today onward.')
    expect(problem({ ...base, date: undefined })).toBe('Pick a date from today onward.')
  })

  it('refuses hours outside opening hours', () => {
    expect(problem({ ...base, startHour: 5, hours: 1 })).toBe(
      'Pick a start time between 6:00 AM and 11:00 PM.',
    )
    expect(problem({ ...base, startHour: 22, hours: 3 })).toBe(
      'A 3-hour Block from 10:00 PM would go past midnight.',
    )
  })

  it('refuses fewer than 1 hour or a fraction', () => {
    expect(problem({ ...base, hours: 0 })).toBe('Block at least 1 whole hour.')
    expect(problem({ ...base, hours: 1.5 })).toBe('Block at least 1 whole hour.')
    expect(problem({ ...base, hours: '2' })).toBe('Block at least 1 whole hour.')
  })
})

describe('checkBlockRange for a whole day', () => {
  const wholeDay = (date, at = now) => checkBlockRange({ date, wholeDay: true, now: at })

  it('covers opening to midnight on a later day', () => {
    expect(wholeDay('2026-12-11')).toEqual({ range: { startHour: 6, hours: 18 }, problem: '' })
  })

  it('covers the next hour to midnight today', () => {
    expect(wholeDay('2026-12-10').range).toEqual({ startHour: 15, hours: 9 })
  })

  it('covers the whole day today before opening', () => {
    const earlyMorning = new Date('2026-12-09T22:00:00Z') // 4 AM on the 10th
    expect(wholeDay('2026-12-10', earlyMorning).range).toEqual({ startHour: 6, hours: 18 })
  })

  it('says so once the last hour of today has started', () => {
    const lateEvening = new Date('2026-12-10T17:30:00Z') // 11:30 PM
    expect(wholeDay('2026-12-10', lateEvening)).toEqual({ range: null, problem: 'No hours are left to Block on this day.' })
  })

  it('refuses a past date or one that is not real', () => {
    expect(wholeDay('2026-12-09').problem).toBe('Pick a date from today onward.')
    expect(wholeDay('2026-02-30').problem).toBe('Pick a date from today onward.')
  })
})

describe('getBlockReasonProblem', () => {
  it('needs a reason of at most 200 characters', () => {
    expect(getBlockReasonProblem('Pitch resurfacing')).toBe('')
    expect(getBlockReasonProblem('   ')).toBe('Give a reason for the Block.')
    expect(getBlockReasonProblem(undefined)).toBe('Give a reason for the Block.')
    expect(getBlockReasonProblem('x'.repeat(201))).toBe('Keep the reason to 200 characters.')
    expect(getBlockReasonProblem(` ${'x'.repeat(200)} `)).toBe('')
  })
})
