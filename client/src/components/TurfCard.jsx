// One turf with a booking link. Props: turf
import { MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'
import TurfImage from '@/components/TurfImage'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { formatTaka } from '@turftime/shared'

export default function TurfCard({ turf }) {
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

        <Button asChild size="lg" className="press">
          <Link to={`/book/${turf.id}`}>Book this turf</Link>
        </Button>
      </div>
    </article>
  )
}
