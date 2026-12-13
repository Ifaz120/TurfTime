// "★ 4.3 · 18", or "No reviews yet" for a Turf nobody has reviewed. Props: turf
import { Star } from 'lucide-react'

export default function RatingSummary({ turf }) {
  if (!turf.reviewCount) return <p className="text-sm text-muted-foreground">No reviews yet</p>
  return (
    <p className="flex items-center gap-1 text-sm font-semibold">
      <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden="true" />
      <span className="tabular-nums">
        {turf.ratingAverage.toFixed(1)} · {turf.reviewCount}
      </span>
      <span className="sr-only">
        average rating from {turf.reviewCount} {turf.reviewCount === 1 ? 'review' : 'reviews'}
      </span>
    </p>
  )
}
