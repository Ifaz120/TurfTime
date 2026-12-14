// The Admin's day schedule: every Booking on one date across all Turfs, or one Turf,
// cancelled ones included, with what's needed to contact or check in a team.
// The day's Blocks sit beside them.
import {
  addDays,
  formatDate,
  formatTaka,
  formatTimeRange,
  getChattogramToday,
  canAdminCancel,
  ROLES,
} from '@turftime/shared'
import { CalendarX, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import BlocksPanel from '@/components/admin/BlocksPanel'
import CancelBookingDialog from '@/components/admin/CancelBookingDialog'
import RefundsPanel from '@/components/admin/RefundsPanel'
import PaymentBadge from '@/components/PaymentBadge'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthedApi } from '@/lib/useApi'
import { useMe } from '@/lib/useMe'
import { useNow } from '@/lib/useNow'

const ALL_TURFS = 'all'

function Status({ booking }) {
  if (booking.status === 'confirmed') return <Badge>Confirmed</Badge>
  if (booking.status === 'pending') return <Badge variant="secondary">Awaiting payment</Badge>
  const by = { [ROLES.admin]: 'Admin', [ROLES.owner]: 'Turf owner', system: 'TurfTime (payment)' }[booking.cancelledBy] ?? 'Player'
  return (
    <div className="space-y-1">
      <Badge variant="destructive">Cancelled by {by}</Badge>
      {booking.cancellationReason && (
        <p className="max-w-48 text-xs text-muted-foreground">{booking.cancellationReason}</p>
      )}
    </div>
  )
}

export default function BookingsSection() {
  const [date, setDate] = useState(() => getChattogramToday())
  const [turfId, setTurfId] = useState(ALL_TURFS)
  // Every Turf, deactivated ones too, since they can still have Bookings
  const turfs = useAuthedApi('/api/admin/turfs').data?.turfs
  const query = new URLSearchParams({ date })
  if (turfId !== ALL_TURFS) query.set('turfId', turfId)
  const { data, error, refresh } = useAuthedApi(`/api/admin/bookings?${query}`)
  const now = useNow()
  const [bookingToCancel, setBookingToCancel] = useState(null)
  const bookings = data?.bookings ?? null
  const { me } = useMe()

  function renderList() {
    if (error) {
      return (
        <Alert variant="destructive">
          <AlertTitle>Could not load Bookings</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )
    }
    if (!bookings) return <Skeleton className="h-48 rounded-3xl" />
    if (bookings.length === 0) {
      return (
        <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-14 text-center">
          <CalendarX className="size-10 text-muted-foreground" aria-hidden="true" />
          <p className="text-muted-foreground">No Bookings on {formatDate(date)}.</p>
        </div>
      )
    }
    return (
      <div className="overflow-x-auto rounded-3xl border">
        <table className="w-full text-left text-sm">
          <caption className="sr-only">Bookings on {formatDate(date)}</caption>
          <thead className="bg-muted/60 text-xs tracking-wide text-muted-foreground uppercase">
            <tr>
              {['Time', 'Turf', 'Player', 'Phone', 'Team', 'Players', 'Price', 'Payment', 'Status', 'Actions'].map((heading) => (
                <th key={heading} scope="col" className="px-4 py-3 font-semibold whitespace-nowrap">
                  <span className={heading === 'Actions' ? 'sr-only' : undefined}>{heading}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y">
            {bookings.map((booking) => (
              <tr key={booking.id} className={booking.status === 'cancelled' ? 'text-muted-foreground' : undefined}>
                <td className="px-4 py-3 font-semibold whitespace-nowrap tabular-nums">
                  {formatTimeRange(booking.startHour, booking.hours)}
                </td>
                <td className="px-4 py-3">
                  {booking.turfName}
                  <span className="block text-xs text-muted-foreground">{booking.sport}</span>
                </td>
                <td className="px-4 py-3">{booking.name}</td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                  <a href={`tel:${booking.phone}`} className="underline-offset-4 hover:underline">
                    {booking.phone}
                  </a>
                </td>
                <td className="px-4 py-3">{booking.teamName}</td>
                <td className="px-4 py-3 tabular-nums">{booking.players}</td>
                <td className="px-4 py-3 whitespace-nowrap tabular-nums">{formatTaka(booking.totalPrice)}</td>
                <td className="px-4 py-3">
                  <PaymentBadge booking={booking} />
                </td>
                <td className="px-4 py-3">
                  <Status booking={booking} />
                </td>
                <td className="px-4 py-3 text-right">
                  {booking.status === 'confirmed' && canAdminCancel(booking, now) && (
                    <Button
                      variant="outline"
                      size="sm"
                      className="press"
                      onClick={() => setBookingToCancel(booking)}
                      aria-label={`Cancel ${booking.name}'s booking at ${formatTimeRange(booking.startHour, booking.hours)}`}
                    >
                      Cancel
                    </Button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }

  return (
    <section className="space-y-5" aria-label="Bookings">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="admin-date">Date</Label>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Previous day"
              onClick={() => setDate(addDays(date, -1))}
            >
              <ChevronLeft />
            </Button>
            <Input
              id="admin-date"
              type="date"
              className="w-40"
              value={date}
              onChange={(event) => event.target.value && setDate(event.target.value)}
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Next day"
              onClick={() => setDate(addDays(date, 1))}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin-turf">Turf</Label>
          <Select value={turfId} onValueChange={setTurfId}>
            <SelectTrigger id="admin-turf" className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL_TURFS}>All Turfs</SelectItem>
              {(turfs ?? []).map((turf) => (
                <SelectItem key={turf.id} value={turf.id}>
                  {turf.active ? turf.name : `${turf.name} (deactivated)`}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button type="button" variant="ghost" onClick={() => setDate(getChattogramToday())}>
          Today
        </Button>
      </div>
      {me?.role === ROLES.admin && <RefundsPanel />}
      <h2 className="text-lg font-bold">{formatDate(date)}</h2>
      <BlocksPanel date={date} turfId={turfId === ALL_TURFS ? null : turfId} turfs={turfs ?? null} />
      <h3 className="font-semibold">Bookings</h3>
      {renderList()}
      <CancelBookingDialog
        booking={bookingToCancel}
        onClose={() => setBookingToCancel(null)}
        onCancelled={refresh}
      />
    </section>
  )
}
