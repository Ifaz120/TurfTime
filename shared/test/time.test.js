import { describe, expect, it } from 'vitest'
import {
  canPlayerCancel,
  getBookingEnd,
  getBookingStart,
  getCancellationCutoff,
  getChattogramToday,
  getNext7Days,
  hasBookingEnded,
  hasBookingStarted,
  canAdminCancel,
  isPastSlot,
  isWithinBookingWindow,
} from '../src/index.js'

describe('test environment', () => {
  it('runs outside Dhaka time', () => {
    expect(new Date('2026-06-01T00:00:00Z').getTimezoneOffset()).toBe(240)
  })
})

describe('getChattogramToday', () => {
  it('is already tomorrow in Chattogram when it is late evening UTC', () => {
    // 19:30 UTC = 01:30 next day in Chattogram, 15:30 in New York
    expect(getChattogramToday(new Date('2026-12-08T19:30:00Z'))).toBe('2026-12-09')
  })

  it('is the same date just before Chattogram midnight', () => {
    expect(getChattogramToday(new Date('2026-12-08T17:59:59Z'))).toBe('2026-12-08')
  })
})

describe('Booking instants', () => {
  const booking = { date: '2026-12-10', startHour: 19, hours: 2 }

  it('Start is the date and start hour in Chattogram time', () => {
    expect(getBookingStart(booking).toISOString()).toBe('2026-12-10T13:00:00.000Z')
  })

  it('end is Start plus the booked hours', () => {
    expect(getBookingEnd(booking).toISOString()).toBe('2026-12-10T15:00:00.000Z')
  })

  it('a Booking ending at midnight ends at the start of the next Chattogram day', () => {
    const late = { date: '2026-12-31', startHour: 22, hours: 2 }
    expect(getBookingEnd(late).toISOString()).toBe('2026-12-31T18:00:00.000Z')
  })

  it('the Cancellation cutoff is 6 hours before Start', () => {
    expect(getCancellationCutoff(booking).toISOString()).toBe('2026-12-10T07:00:00.000Z')
  })

  it('the cutoff of an early-morning Booking falls on the previous day', () => {
    const early = { date: '2026-12-10', startHour: 6, hours: 1 }
    // 06:00 on the 10th in Chattogram = 00:00 UTC; cutoff = 18:00 UTC on the 9th
    expect(getCancellationCutoff(early).toISOString()).toBe('2026-12-09T18:00:00.000Z')
  })
})

describe('canPlayerCancel', () => {
  const booking = { date: '2026-12-10', startHour: 19, hours: 2 }

  it('is true just before the cutoff', () => {
    expect(canPlayerCancel(booking, new Date('2026-12-10T06:59:59.999Z'))).toBe(true)
  })

  it('is false at the cutoff', () => {
    expect(canPlayerCancel(booking, new Date('2026-12-10T07:00:00.000Z'))).toBe(false)
  })

  it('is false once the Booking has started or ended', () => {
    expect(canPlayerCancel(booking, new Date('2026-12-10T13:30:00Z'))).toBe(false)
    expect(canPlayerCancel(booking, new Date('2026-12-11T00:00:00Z'))).toBe(false)
  })
})

describe('canAdminCancel', () => {
  const booking = { date: '2026-12-10', startHour: 19, hours: 2 }

  it('is true past the Player cutoff, up to one second before Start', () => {
    expect(canAdminCancel(booking, new Date('2026-12-10T12:59:59Z'))).toBe(true)
  })

  it('is false from Start on', () => {
    expect(canAdminCancel(booking, new Date('2026-12-10T13:00:00Z'))).toBe(false)
  })
})

describe('hasBookingStarted', () => {
  const booking = { date: '2026-12-10', startHour: 19, hours: 2 }

  it('is false one second before Start', () => {
    expect(hasBookingStarted(booking, new Date('2026-12-10T12:59:59Z'))).toBe(false)
  })

  it('is true at Start', () => {
    expect(hasBookingStarted(booking, new Date('2026-12-10T13:00:00Z'))).toBe(true)
  })
})

describe('hasBookingEnded', () => {
  const booking = { date: '2026-12-10', startHour: 19, hours: 2 }

  it('is false while the last Slot is still being played', () => {
    expect(hasBookingEnded(booking, new Date('2026-12-10T14:59:59Z'))).toBe(false)
  })

  it('is true at the end', () => {
    expect(hasBookingEnded(booking, new Date('2026-12-10T15:00:00Z'))).toBe(true)
  })
})

describe('isPastSlot', () => {
  // 14:20 in Chattogram on 2026-12-10
  const now = new Date('2026-12-10T08:20:00Z')

  it('the Slot in progress is not past', () => {
    expect(isPastSlot('2026-12-10', 14, now)).toBe(false)
  })

  it('the Slot that ended this hour is past', () => {
    expect(isPastSlot('2026-12-10', 13, now)).toBe(true)
  })

  it('later Slots today and Slots on later dates are not past', () => {
    expect(isPastSlot('2026-12-10', 15, now)).toBe(false)
    expect(isPastSlot('2026-12-11', 6, now)).toBe(false)
  })

  it('any Slot on an earlier date is past', () => {
    expect(isPastSlot('2026-12-09', 23, now)).toBe(true)
  })

  describe('around Chattogram midnight', () => {
    // 00:30 on 2026-12-11 in Chattogram, still 2026-12-10 in New York and UTC
    const justAfterMidnight = new Date('2026-12-10T18:30:00Z')

    it("yesterday's 11 PM Slot is past", () => {
      expect(isPastSlot('2026-12-10', 23, justAfterMidnight)).toBe(true)
    })

    it("the new day's first Slot is not past", () => {
      expect(isPastSlot('2026-12-11', 6, justAfterMidnight)).toBe(false)
    })
  })

  it("the 11 PM Slot is not past at 11:59 PM", () => {
    expect(isPastSlot('2026-12-10', 23, new Date('2026-12-10T17:59:00Z'))).toBe(false)
  })
})

describe('getNext7Days', () => {
  it('starts at the Chattogram date, not the host date', () => {
    // 01:30 on 2026-12-09 in Chattogram, still 2026-12-08 in New York
    const days = getNext7Days(new Date('2026-12-08T19:30:00Z'))
    expect(days.map((day) => day.value)).toEqual([
      '2026-12-09',
      '2026-12-10',
      '2026-12-11',
      '2026-12-12',
      '2026-12-13',
      '2026-12-14',
      '2026-12-15',
    ])
  })

  it('labels the first day Today and the others by weekday, day and month', () => {
    const [today, tomorrow] = getNext7Days(new Date('2026-12-30T19:30:00Z'))
    expect(today).toEqual({ value: '2026-12-31', weekday: 'Today', day: 31, month: 'Dec' })
    expect(tomorrow).toEqual({ value: '2027-01-01', weekday: 'Fri', day: 1, month: 'Jan' })
  })
})

describe('isWithinBookingWindow', () => {
  const now = new Date('2026-12-08T19:30:00Z') // 2026-12-09 in Chattogram

  it('accepts today through the sixth day after', () => {
    expect(isWithinBookingWindow('2026-12-09', now)).toBe(true)
    expect(isWithinBookingWindow('2026-12-15', now)).toBe(true)
  })

  it('rejects yesterday and the seventh day after', () => {
    expect(isWithinBookingWindow('2026-12-08', now)).toBe(false)
    expect(isWithinBookingWindow('2026-12-16', now)).toBe(false)
  })

  it('rejects text that is not a real date', () => {
    expect(isWithinBookingWindow('2026-12-1', now)).toBe(false)
    expect(isWithinBookingWindow('tomorrow', now)).toBe(false)
  })
})
