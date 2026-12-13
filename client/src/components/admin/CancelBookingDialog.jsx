// Asks an Admin or Turf owner for the Cancellation reason the Player will see, then cancels.
// Props: booking (null when closed), onClose, onCancelled
import { CANCELLATION_REASON_MAX, formatDate, formatTimeRange, getCancellationReasonProblem } from '@turftime/shared'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useSignInAgain } from '@/lib/useSignInAgain'

// Shown instead of the server's message when the Booking changed while the dialog was open
const RACE_MESSAGES = {
  ALREADY_CANCELLED: 'This booking was already cancelled a moment ago. The list has been updated.',
  BOOKING_STARTED: 'This booking has started, so it can no longer be cancelled.',
}

export default function CancelBookingDialog({ booking, onClose, onCancelled }) {
  const { getIdToken } = useAuth()
  const signInAgain = useSignInAgain()
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState('')
  const [cancelling, setCancelling] = useState(false)
  // Keeps the text on screen while the dialog animates closed
  const [shown, setShown] = useState(booking)
  if (booking && booking !== shown) setShown(booking)

  function close() {
    setReason('')
    setProblem('')
    onClose()
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = getCancellationReasonProblem(reason)
    setProblem(found)
    if (found) return

    setCancelling(true)
    try {
      await apiFetch(`/api/admin/bookings/${booking.id}/cancel`, {
        method: 'POST',
        body: { reason },
        token: await getIdToken(),
      })
      toast.success(`Booking cancelled. ${booking.name} will see your reason.`)
      close()
      onCancelled()
    } catch (error) {
      if (error.status === 401) {
        await signInAgain()
        return
      }
      if (error.fields?.reason) {
        setProblem(error.fields.reason)
        return
      }
      toast.error(RACE_MESSAGES[error.code] ?? error.message)
      close()
      onCancelled()
    } finally {
      setCancelling(false)
    }
  }

  return (
    <Dialog open={booking !== null} onOpenChange={(open) => !open && close()}>
      <DialogContent>
        <form onSubmit={handleSubmit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>Cancel {shown?.name}'s booking?</DialogTitle>
            <DialogDescription>
              {shown &&
                `${shown.turfName}, ${formatDate(shown.date)}, ${formatTimeRange(shown.startHour, shown.hours)}. The slot will open for other players.`}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="cancel-reason">Reason, shown to the Player</Label>
            <Textarea
              id="cancel-reason"
              rows={3}
              maxLength={CANCELLATION_REASON_MAX}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              aria-invalid={problem ? true : undefined}
              aria-describedby="cancel-reason-hint"
              placeholder="For example: the floodlights are being repaired."
            />
            <p id="cancel-reason-hint" className="flex justify-between gap-3 text-xs">
              <span className="text-destructive" role={problem ? 'alert' : undefined}>
                {problem}
              </span>
              <span className="text-muted-foreground tabular-nums">
                {reason.trim().length}/{CANCELLATION_REASON_MAX}
              </span>
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" className="press" onClick={close}>
              Keep booking
            </Button>
            <Button type="submit" variant="destructive" className="press" disabled={cancelling}>
              {cancelling && <Loader2 className="animate-spin" />}
              Cancel booking
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
