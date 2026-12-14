// How each Turf did over a date range: Bookings, booked hours, Expected revenue and
// Occupancy, with a total row. Payment happens at the Turf, so it's always Expected revenue.
import { addDays, formatDate, formatTaka, getChattogramToday, getStatsRangeProblem } from '@turftime/shared'
import { useState } from 'react'
import ErrorMessage from '@/components/ErrorMessage'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuthedApi } from '@/lib/useApi'

const COLUMNS = ['Turf', 'Bookings', 'Booked hours', 'Blocked hours', 'Open hours', 'Expected revenue', 'Paid online', 'Occupancy']

function formatOccupancy(occupancy) {
  return occupancy === null ? '–' : `${Math.round(occupancy * 100)}%`
}

function Figures({ row }) {
  const cell = 'px-4 py-3 text-right tabular-nums whitespace-nowrap'
  return (
    <>
      <td className={cell}>{row.bookings}</td>
      <td className={cell}>{row.bookedHours}</td>
      <td className={cell}>{row.blockedHours}</td>
      <td className={cell}>{row.openHours}</td>
      <td className={cell}>{formatTaka(row.expectedRevenue)}</td>
      <td className={cell}>{formatTaka(row.paidOnline)}</td>
      <td className={cell}>{formatOccupancy(row.occupancy)}</td>
    </>
  )
}

export default function TotalsSection() {
  const [from, setFrom] = useState(() => getChattogramToday())
  const [to, setTo] = useState(() => addDays(getChattogramToday(), 6))
  const problem = getStatsRangeProblem(from, to)

  return (
    <section className="space-y-5" aria-label="Totals">
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="totals-from">From</Label>
          <Input
            id="totals-from"
            type="date"
            className="w-40"
            value={from}
            onChange={(event) => event.target.value && setFrom(event.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="totals-to">To</Label>
          <Input
            id="totals-to"
            type="date"
            className="w-40"
            min={from}
            value={to}
            onChange={(event) => event.target.value && setTo(event.target.value)}
          />
        </div>
      </div>
      {problem ? <ErrorMessage>{problem}</ErrorMessage> : <TotalsTable from={from} to={to} />}
      <p className="text-xs text-muted-foreground">
        Expected revenue is the price of confirmed Bookings. Paid online is the part of it already collected through the
        gateway; the rest is paid at the Turf, so it isn&apos;t cash collected. A cancelled Booking is never counted, whether or not its refund has been paid. Occupancy is booked hours out of open hours; Blocked hours aren&apos;t open.
      </p>
    </section>
  )
}

function TotalsTable({ from, to }) {
  const { data, error } = useAuthedApi(`/api/admin/stats?${new URLSearchParams({ from, to })}`)

  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Could not load the totals</AlertTitle>
        <AlertDescription>{error.message}</AlertDescription>
      </Alert>
    )
  }
  if (!data) return <Skeleton className="h-48 rounded-3xl" />

  return (
    <div className="overflow-x-auto rounded-3xl border">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">
          Totals from {formatDate(from)} to {formatDate(to)}, {data.days} days
        </caption>
        <thead className="bg-muted/60 text-xs tracking-wide text-muted-foreground uppercase">
          <tr>
            {COLUMNS.map((heading, index) => (
              <th
                key={heading}
                scope="col"
                className={`px-4 py-3 font-semibold whitespace-nowrap ${index > 0 ? 'text-right' : ''}`}
              >
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {data.turfs.map((row) => (
            <tr key={row.turfId}>
              <th scope="row" className="px-4 py-3 font-medium">
                {row.name}
                {!row.active && (
                  <Badge variant="secondary" className="ml-2">
                    Deactivated
                  </Badge>
                )}
              </th>
              <Figures row={row} />
            </tr>
          ))}
        </tbody>
        <tfoot className="border-t-2 bg-muted/30 font-semibold">
          <tr>
            <th scope="row" className="px-4 py-3">
              Total, {data.days} {data.days === 1 ? 'day' : 'days'}
            </th>
            <Figures row={data.total} />
          </tr>
        </tfoot>
      </table>
    </div>
  )
}
