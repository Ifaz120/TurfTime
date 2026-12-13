// One turf with a booking link. Props: turf, and match when a time was searched:
// { status: 'open' | 'taken', alternatives, date, startHour, hours }
import { MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import RatingSummary from '@/components/RatingSummary'
import TurfImage from '@/components/TurfImage'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatHour, formatTaka, formatTimeRange } from '@turftime/shared'

// The booking page with a date, start time and length already chosen
function bookingPath(turfId, { date, hours }, startHour) {
  return `/book/${turfId}?${new URLSearchParams({ date, start: String(startHour), hours: String(hours) })}`
}

function SearchMatch({ turf, match }) {
  const { status, alternatives = [], startHour, hours } = match
  if (status === 'open') {
    return (
      <div className="rounded-2xl bg-emerald-50 p-3 text-sm text-emerald-900 dark:bg-emerald-500/10 dark:text-emerald-200">
        <p className="font-bold">Open {formatTimeRange(startHour, hours)}</p>
      </div>
    )
  }
  return (
    <div className="space-y-2 rounded-2xl bg-muted p-3 text-sm">
      <p className="font-bold">Taken at {formatHour(startHour)}</p>
      {alternatives.length === 0 ? (
        <p className="text-muted-foreground">Nothing else Open within 2 hours.</p>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-muted-foreground">Open at</span>
          {alternatives.map((hour) => (
            <Button key={hour} asChild size="sm" variant="outline" className="press">
              <Link to={bookingPath(turf.id, match, hour)}>{formatHour(hour)}</Link>
            </Button>
          ))}
        </div>
      )}
    </div>
  )
}

export default function TurfCard({ turf, match }) {
  return (
    <article className="group flex flex-col overflow-hidden rounded-3xl bg-card shadow-sm ring-1 ring-foreground/5 transition-shadow duration-300 hover:shadow-xl">
      <div className="overflow-hidden">
        <TurfImage
          src={turf.image}
          alt={turf.name}
          className="h-48 w-full transition-transform duration-500 ease-spring group-hover:scale-105"
        />
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex flex-wrap gap-1.5">
          {turf.sports.map((sport) => (
            <Badge key={sport} variant="secondary">
              {sport}
            </Badge>
          ))}
        </div>

        <div>
          <h3 className="section-title">{turf.name}</h3>
          <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-4 shrink-0" aria-hidden="true" />
            {turf.location}
          </p>
          <div className="mt-1.5">
            <RatingSummary turf={turf} />
          </div>
        </div>

        {turf.description && <p className="text-sm text-muted-foreground">{turf.description}</p>}

        <dl className="mt-auto grid grid-cols-2 gap-2 rounded-2xl bg-muted p-3 text-sm">
          <div>
            <dt className="text-muted-foreground">6 AM to 6 PM</dt>
            <dd className="font-bold tabular-nums">{formatTaka(turf.dayRate)} / hour</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">6 PM to midnight</dt>
            <dd className="font-bold tabular-nums">{formatTaka(turf.peakRate)} / hour</dd>
          </div>
        </dl>

        {match && <SearchMatch turf={turf} match={match} />}

        <Button asChild size="lg" className="press" variant={match?.status === 'taken' ? 'outline' : 'default'}>
          <Link to={match?.status === 'open' ? bookingPath(turf.id, match, match.startHour) : `/book/${turf.id}`}>
            {match?.status === 'open' ? `Book ${formatHour(match.startHour)}` : 'Book this turf'}
          </Link>
        </Button>
      </div>
    </article>
  )
}
