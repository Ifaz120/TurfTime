import { describe, expect, it } from 'vitest'
import { calculatePrice } from '../src/index.js'

const turf = { dayRate: 1500, peakRate: 2500 }

describe('calculatePrice', () => {
  it('charges the day rate for Slots before 6 PM', () => {
    expect(calculatePrice(turf, 15, 2).total).toBe(3000)
  })

  it('charges each Slot its own rate when a Booking crosses 6 PM', () => {
    const { breakdown, total } = calculatePrice(turf, 17, 3)
    expect(breakdown).toEqual([
      { hour: 17, isPeak: false, price: 1500 },
      { hour: 18, isPeak: true, price: 2500 },
      { hour: 19, isPeak: true, price: 2500 },
    ])
    expect(total).toBe(6500)
  })

  it('charges the peak rate for the last Slot of the day', () => {
    expect(calculatePrice(turf, 23, 1).total).toBe(2500)
  })
})
