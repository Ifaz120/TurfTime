// How long a Pay-now Booking holds its Slots while the Player is at the gateway
export const PAYMENT_HOLD_MINUTES = 10

// Where a Booking is paid: at the Turf (the default) or online through the gateway (ADR-0007)
export const PAYMENT_METHODS = { venue: 'venue', online: 'online' }

// The money side of a Booking. 'unpaid' covers both Pay at Turf and a Pay-now Booking not yet paid.
export const PAYMENT_STATES = { unpaid: 'unpaid', paid: 'paid', refundDue: 'refund_due', refunded: 'refunded' }

// The short label the Player, Admin and Turf owner see for a Booking's payment
export function getPaymentLabel(booking) {
  if (booking.paymentStatus === PAYMENT_STATES.refunded) return 'Refunded'
  if (booking.paymentStatus === PAYMENT_STATES.refundDue) return 'Refund due'
  if (booking.paymentStatus === PAYMENT_STATES.paid) return 'Paid online'
  if (booking.paymentMethod === PAYMENT_METHODS.online) {
    return booking.status === 'pending' ? 'Awaiting payment' : 'Not paid'
  }
  return 'Pay at Turf'
}

// The gateway wants an amount like "1500.00"
export function formatGatewayAmount(amount) {
  return Number(amount).toFixed(2)
}
