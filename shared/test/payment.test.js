import { describe, expect, it } from 'vitest'
import { formatGatewayAmount, getPaymentLabel } from '../src/index.js'

describe('getPaymentLabel', () => {
  it('names every payment state', () => {
    expect(getPaymentLabel({ status: 'confirmed', paymentMethod: 'venue', paymentStatus: 'unpaid' })).toBe('Pay at Turf')
    expect(getPaymentLabel({ status: 'confirmed', paymentMethod: 'online', paymentStatus: 'paid' })).toBe('Paid online')
    expect(getPaymentLabel({ status: 'pending', paymentMethod: 'online', paymentStatus: 'unpaid' })).toBe('Awaiting payment')
    expect(getPaymentLabel({ status: 'cancelled', paymentMethod: 'online', paymentStatus: 'unpaid' })).toBe('Not paid')
    expect(getPaymentLabel({ status: 'cancelled', paymentMethod: 'online', paymentStatus: 'refund_due' })).toBe('Refund due')
    expect(getPaymentLabel({ status: 'cancelled', paymentMethod: 'online', paymentStatus: 'refunded' })).toBe('Refunded')
  })

  it('treats old Bookings with no payment fields as Pay at Turf', () => {
    expect(getPaymentLabel({ status: 'confirmed' })).toBe('Pay at Turf')
  })
})

describe('formatGatewayAmount', () => {
  it('uses two decimals', () => {
    expect(formatGatewayAmount(1500)).toBe('1500.00')
  })
})
