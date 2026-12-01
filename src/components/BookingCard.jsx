// One booking. Props: booking, onCancel (optional, shows the cancel button)
import { CalendarDays, Clock, Users } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { formatDate, formatTaka, formatTimeRange } from '@/lib/bookingUtils'

export default function BookingCard({ booking, onCancel }) {
  const isCancelled = booking.status === 'cancelled'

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
          <Badge variant={isCancelled ? 'destructive' : 'secondary'}>
            {isCancelled ? 'Cancelled' : 'Confirmed'}
          </Badge>
        </div>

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
          {onCancel && (
            <Button variant="destructive" className="press" onClick={() => onCancel(booking)}>
              Cancel booking
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  )
}
