import { TriangleAlert } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  canPlayerCancel,
  CANCELLATION_CUTOFF_HOURS,
  formatDate,
  formatTaka,
  formatTimeRange,
} from '@turftime/shared'

// Props: booking (as the API returned it), now, onClose
export default function ConfirmationDialog({ booking, now, onClose }) {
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

        {/* Booked inside the Cancellation cutoff: there is no way back */}
        {!canPlayerCancel(booking, now) && (
          <Alert>
            <TriangleAlert />
            <AlertTitle>This booking can&apos;t be cancelled</AlertTitle>
            <AlertDescription>
              It starts within {CANCELLATION_CUTOFF_HOURS} hours, after the cancellation cutoff.
            </AlertDescription>
          </Alert>
        )}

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
