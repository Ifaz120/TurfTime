// Bookings whose online payment must be refunded by hand: an Admin pays each one back from the
// gateway's merchant panel, then marks it refunded here (ADR-0007). Admin only: the server enforces it.
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useAuthedApi } from '@/lib/useApi'
import { formatDate, formatTaka, formatTimeRange } from '@turftime/shared'

export default function RefundsPanel() {
  const { getIdToken } = useAuth()
  const { data, refresh } = useAuthedApi('/api/admin/bookings/refunds')
  const [busyId, setBusyId] = useState(null)
  const refunds = data?.bookings ?? []

  async function markRefunded(booking) {
    setBusyId(booking.id)
    try {
      await apiFetch(`/api/admin/bookings/${booking.id}/refunded`, { method: 'POST', token: await getIdToken() })
      toast.success(`Marked ${booking.name}'s refund as paid.`)
    } catch (error) {
      toast.error(error.message)
    } finally {
      setBusyId(null)
      refresh()
    }
  }

  if (refunds.length === 0) return null

  return (
    <section className="space-y-3 rounded-3xl border border-destructive/30 bg-destructive/5 p-4" aria-label="Refunds due">
      <div className="flex items-center gap-2">
        <h3 className="font-semibold">Refunds due</h3>
        <Badge variant="destructive">{refunds.length}</Badge>
      </div>
      <p className="text-xs text-muted-foreground">
        Refund each one in the SSLCommerz merchant panel (match the bank transaction), then mark it refunded here.
      </p>
      <ul className="divide-y">
        {refunds.map((booking) => (
          <li key={booking.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-sm">
            <span>
              <strong>{formatTaka(booking.paidAmount ?? booking.totalPrice)}</strong> to {booking.name} (
              <a href={`tel:${booking.phone}`} className="underline-offset-4 hover:underline">
                {booking.phone}
              </a>
              ), {booking.turfName}, {formatDate(booking.date)} {formatTimeRange(booking.startHour, booking.hours)}
              {booking.refundNote && <span className="block text-xs text-muted-foreground">{booking.refundNote}</span>}
            </span>
            <Button size="sm" variant="outline" className="press" disabled={busyId === booking.id} onClick={() => markRefunded(booking)}>
              {busyId === booking.id && <Loader2 className="animate-spin" />}
              Mark refunded
            </Button>
          </li>
        ))}
      </ul>
    </section>
  )
}
