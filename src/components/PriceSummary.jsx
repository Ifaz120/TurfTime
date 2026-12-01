// Price per hour and total. Props: turf, date, startHour, hours
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import {
  calculatePrice,
  CLOSING_HOUR,
  formatDate,
  formatTaka,
  formatTimeRange,
} from '@/lib/bookingUtils'

export default function PriceSummary({ turf, date, startHour, hours }) {
  const hasSelection = startHour !== null
  const billableHours = hasSelection ? Math.min(hours, CLOSING_HOUR - startHour) : 0
  const { breakdown, total } = calculatePrice(turf, startHour ?? 0, billableHours)

  return (
    <section aria-live="polite" className="rounded-3xl bg-card p-5 shadow-sm ring-1 ring-foreground/5">
      <h2 className="section-title">Price summary</h2>
      <p className="mt-1 text-sm text-muted-foreground">{formatDate(date)}</p>

      {!hasSelection ? (
        <p className="mt-4 text-sm text-muted-foreground">Pick a start time to see the price.</p>
      ) : (
        <>
          <ul className="mt-4 space-y-2">
            {breakdown.map((item) => (
              <li key={item.hour} className="flex items-center justify-between gap-2 text-sm">
                <span className="flex flex-wrap items-center gap-2">
                  {formatTimeRange(item.hour, 1)}
                  {item.isPeak && (
                    <Badge className="bg-flood text-neutral-900">Peak hour</Badge>
                  )}
                </span>
                <span className="font-semibold tabular-nums">{formatTaka(item.price)}</span>
              </li>
            ))}
          </ul>
          <Separator className="my-4" />
          <p className="flex items-baseline justify-between">
            <span className="font-semibold">Total</span>
            <span className="text-3xl font-extrabold tracking-tight tabular-nums">
              {formatTaka(total)}
            </span>
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Pay at the turf.</p>
        </>
      )}
    </section>
  )
}
