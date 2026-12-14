import { CircleCheck, CircleX, Loader2, TriangleAlert } from 'lucide-react'
import { useEffect } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import PageWrapper from '@/components/PageWrapper'
import PaymentBadge from '@/components/PaymentBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthedApi } from '@/lib/useApi'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { formatDate, formatTaka, formatTimeRange, PAYMENT_STATES } from '@turftime/shared'

const POLL_MS = 3000

// Where the payment gateway sends the Player back to. Nothing here is believed from the address:
// it asks our server for the Booking's real state, which only changes once the gateway has vouched for the payment.
export default function PaymentResult() {
  useDocumentTitle('Payment')
  const [searchParams] = useSearchParams()
  const bookingId = searchParams.get('booking')
  const { data, error, refresh } = useAuthedApi(bookingId ? `/api/bookings/${encodeURIComponent(bookingId)}` : '/api/bookings/mine')
  const booking = bookingId ? (data?.booking ?? null) : null
  const waiting = booking?.status === 'pending'

  // The gateway can take a moment to tell our server; look again until it settles
  useEffect(() => {
    if (!waiting) return undefined
    const timer = setInterval(refresh, POLL_MS)
    return () => clearInterval(timer)
  }, [waiting, refresh])

  if (!bookingId || error?.status === 404) {
    return (
      <PageWrapper title="Payment" subtitle="We could not find that payment.">
        <Button asChild size="lg" className="press">
          <Link to="/my-bookings">Go to My Bookings</Link>
        </Button>
      </PageWrapper>
    )
  }
  if (error) {
    return (
      <PageWrapper title="Payment" subtitle="We could not check your payment.">
        <Alert variant="destructive">
          <AlertTitle>Could not load the booking</AlertTitle>
          <AlertDescription>{error.message} Check My Bookings to see where it stands.</AlertDescription>
        </Alert>
      </PageWrapper>
    )
  }
  if (!booking) return <Skeleton className="mx-auto mt-10 h-56 max-w-xl rounded-3xl" />

  const summary = `${booking.turfName}, ${formatDate(booking.date)}, ${formatTimeRange(booking.startHour, booking.hours)}`

  let outcome
  if (booking.status === 'confirmed') {
    outcome = {
      icon: <CircleCheck className="size-10 text-emerald-600" aria-hidden="true" />,
      title: 'Payment received. Your slot is booked.',
      text: `${summary}. You paid ${formatTaka(booking.paidAmount ?? booking.totalPrice)}, so there is nothing to pay at the Turf. We emailed you the details.`,
    }
  } else if (booking.status === 'pending') {
    outcome = {
      icon: <Loader2 className="size-10 animate-spin text-muted-foreground" aria-hidden="true" />,
      title: 'Confirming your payment…',
      text: `${summary}. This usually takes a few seconds. Please keep this page open.`,
    }
  } else if (booking.paymentStatus === PAYMENT_STATES.refundDue || booking.paymentStatus === PAYMENT_STATES.refunded) {
    outcome = {
      icon: <TriangleAlert className="size-10 text-amber-600" aria-hidden="true" />,
      title: 'We received your payment, but could not confirm the booking',
      text: `${summary}. ${booking.refundNote ?? 'The hours were no longer held for you.'} A full refund of ${formatTaka(booking.paidAmount ?? booking.totalPrice)} is due to you. We refund by hand, so please allow a few days.`,
    }
  } else {
    outcome = {
      icon: <CircleX className="size-10 text-destructive" aria-hidden="true" />,
      title: 'The payment was not completed',
      text: `${summary}. No money was taken and the hours are open again. You can book again, or pay at the Turf.`,
    }
  }

  return (
    <PageWrapper title="Payment" subtitle="The result of your online payment.">
      <section className="mx-auto flex max-w-xl flex-col items-center gap-4 rounded-3xl bg-card p-8 text-center shadow-sm ring-1 ring-foreground/5">
        {outcome.icon}
        <h2 className="section-title">{outcome.title}</h2>
        <p className="text-sm text-muted-foreground">{outcome.text}</p>
        <PaymentBadge booking={booking} />
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Button asChild size="lg" className="press">
            <Link to="/my-bookings">View My Bookings</Link>
          </Button>
          {booking.status === 'cancelled' && (
            <Button asChild size="lg" variant="outline" className="press">
              <Link to={`/book/${booking.turfId}`}>Book again</Link>
            </Button>
          )}
        </div>
      </section>
    </PageWrapper>
  )
}
