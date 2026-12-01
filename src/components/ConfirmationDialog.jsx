import { useNavigate } from 'react-router-dom'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { formatDate, formatTaka, formatTimeRange } from '@/lib/bookingUtils'

export default function ConfirmationDialog({ booking, onClose }) {
  const navigate = useNavigate()

  if (!booking) return null

  const rows = [
    ['Booking ID', booking.id.slice(0, 8).toUpperCase()],
    ['Turf', booking.turfName],
    ['Sport', booking.sport],
    ['Date', formatDate(booking.date)],
    ['Time', formatTimeRange(booking.startHour, booking.hours)],
    ['Duration', `${booking.hours} ${booking.hours === 1 ? 'hour' : 'hours'}`],
    ['Players', booking.players],
    ['Total price', formatTaka(booking.totalPrice)],
  ]

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90svh] overflow-y-auto p-6 sm:max-w-md">
        <DialogHeader className="items-start">
          <Badge className="h-7 bg-emerald-600 px-3 text-sm text-white">Confirmed ✅</Badge>
          <DialogTitle>Your slot is booked</DialogTitle>
          <DialogDescription>Please arrive 10 minutes before your start time.</DialogDescription>
        </DialogHeader>

        <dl className="divide-y rounded-2xl bg-muted px-4">
          {rows.map(([label, value]) => (
            <div key={label} className="flex justify-between gap-4 py-2.5">
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="text-right font-semibold">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="grid gap-2 sm:grid-cols-2">
          <Button size="lg" className="press" onClick={() => navigate('/my-bookings')}>
            View My Bookings
          </Button>
          <Button size="lg" variant="outline" className="press" onClick={onClose}>
            Book Another
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
