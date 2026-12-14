// One booking. Props: booking, now, onCancel (optional, shows the cancel button),
// reviewable (optional, shows a "Review this Turf" link)
import { CalendarDays, Clock, Lock, Star, Users } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import PaymentBadge from '@/components/PaymentBadge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import {
  canPlayerCancel,
  formatChattogramDateTime,
  formatDate,
  formatDuration,
  formatTaka,
  formatTimeRange,
  getBookingStart,
  getCancellationCutoff,
  PAYMENT_STATES,
  ROLES,
} from '@turftime/shared'

// Why a Booking can or can't be cancelled, in Chattogram time (ADR-0001)
function getCancelNote(booking, now) {
  if (canPlayerCancel(booking, now)) {
    return `Free to cancel until ${formatChattogramDateTime(getCancellationCutoff(booking))}`
  }
  const untilStart = getBookingStart(booking) - now
  return untilStart > 0
    ? `Cancellation closed: starts in ${formatDuration(untilStart)}`
    : 'Cancellation closed: already started'
}

// Who cancelled a cancelled Booking; an Admin or Turf owner always gives the Player a reason.
// Before Admin Cancellations existed only Players could cancel, so no cancelledBy means them.
function describeCancellation(booking) {
  let text = 'Cancelled by you'
  if (booking.cancelledBy === ROLES.admin) text = `Cancelled by TurfTime: ${booking.cancellationReason}`
  else if (booking.cancelledBy === ROLES.owner) text = `Cancelled by ${booking.turfName}: ${booking.cancellationReason}`
  else if (booking.cancelledBy === 'system') text = `Not booked: ${booking.cancellationReason}`
  if (booking.paymentStatus === PAYMENT_STATES.refundDue) {
    text += ` You paid ${formatTaka(booking.paidAmount ?? booking.totalPrice)} online, so a full refund is due to you. We refund by hand, so please allow a few days.`
  } else if (booking.paymentStatus === PAYMENT_STATES.refunded) {
    text += ' Your online payment has been refunded.'
  }
  return text
}

export default function BookingCard({ booking, now, onCancel, reviewable }) {
  const isCancelled = booking.status === 'cancelled'
  const isPending = booking.status === 'pending'
  // An unpaid Booking can always be dropped: nothing was confirmed or paid
  const canCancel = isPending || canPlayerCancel(booking, now)

  return (
    <Card className="rounded-3xl text-base shadow-sm [--card-spacing:--spacing(5)]">
      <CardContent className="flex flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="section-title">{booking.turfName}</h2>
            <p className="text-sm text-muted-foreground">
              {booking.sport} for {booking.teamName}
            </p>
          </div>
          <div className="flex flex-col items-end gap-1">
            <Badge variant={isCancelled ? 'destructive' : 'secondary'}>
              {isCancelled ? 'Cancelled' : isPending ? 'Not confirmed' : 'Confirmed'}
            </Badge>
            <PaymentBadge booking={booking} />
          </div>
        </div>

        {isCancelled && (
          <p className="rounded-2xl bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {describeCancellation(booking)}
          </p>
        )}

        <ul className="space-y-1.5 text-sm">
          <li className="flex items-center gap-2">
            <CalendarDays className="size-4 text-muted-foreground" aria-hidden="true" />
            {formatDate(booking.date)}
          </li>
          <li className="flex items-center gap-2">
            <Clock className="size-4 text-muted-foreground" aria-hidden="true" />
            {formatTimeRange(booking.startHour, booking.hours)}
          </li>
          <li className="flex items-center gap-2">
            <Users className="size-4 text-muted-foreground" aria-hidden="true" />
            {booking.players} players
          </li>
        </ul>

        <div className="mt-auto flex items-end justify-between gap-3 border-t pt-3">
          <div>
            <p className="text-xl font-extrabold tabular-nums">{formatTaka(booking.totalPrice)}</p>
            <p className="text-xs text-muted-foreground">
              ID {booking.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
          {reviewable && (
            <Button asChild variant="outline" className="press">
              <Link to={`/book/${booking.turfId}#reviews`}>
                <Star />
                Review this Turf
              </Link>
            </Button>
          )}
          {onCancel && (
            <Button
              variant="destructive"
              className="press"
              onClick={() => onCancel(booking)}
              disabled={!canCancel}
              aria-describedby={`cancel-note-${booking.id}`}
            >
              Cancel booking
            </Button>
          )}
        </div>
        {onCancel && (
          <p
            id={`cancel-note-${booking.id}`}
            className="flex items-center gap-1.5 text-xs text-muted-foreground"
          >
            {!canCancel && <Lock className="size-3.5" aria-hidden="true" />}
            {isPending
              ? `Hours held until ${formatChattogramDateTime(new Date(booking.holdExpiresAt))} while payment completes`
              : getCancelNote(booking, now)}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
