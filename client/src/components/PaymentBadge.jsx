// How a Booking is paid, as a small badge: Pay at Turf, Awaiting payment, Paid online, Refund due, Refunded.
// Props: booking
import { Badge } from '@/components/ui/badge'
import { getPaymentLabel, PAYMENT_METHODS } from '@turftime/shared'

export default function PaymentBadge({ booking }) {
  // A cancelled Pay-at-Turf Booking has no payment story worth showing
  if (booking.status === 'cancelled' && booking.paymentMethod !== PAYMENT_METHODS.online) return null
  const label = getPaymentLabel(booking)
  const variant = label === 'Refund due' ? 'destructive' : label === 'Paid online' ? 'default' : 'outline'
  return <Badge variant={variant}>{label}</Badge>
}
