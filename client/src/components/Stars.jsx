// Filled and empty stars for a whole rating, read-only. Props: rating (1–5), className
import { Star } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function Stars({ rating, className }) {
  return (
    <span className={cn('inline-flex', className)} role="img" aria-label={`${rating} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((value) => (
        <Star
          key={value}
          aria-hidden="true"
          className={cn('size-4', value <= rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40')}
        />
      ))}
    </span>
  )
}
