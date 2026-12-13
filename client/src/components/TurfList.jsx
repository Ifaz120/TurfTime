// Turf cards with loading and error states. Props: turfs, loading, error, onRetry, empty, matches (by turf id, optional)
import TurfCard from '@/components/TurfCard'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

const grid = 'grid gap-6 sm:grid-cols-2 lg:grid-cols-3'

export default function TurfList({ turfs, loading, error, onRetry, empty = 'No turfs to show.', matches }) {
  if (error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Turfs could not be loaded</AlertTitle>
        <AlertDescription className="flex flex-col items-start gap-3">
          {error.message}
          <Button variant="outline" size="sm" className="press" onClick={onRetry}>
            Try again
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (loading) {
    return (
      <div className={grid} role="status" aria-label="Loading turfs">
        {[1, 2, 3].map((item) => (
          <Skeleton key={item} className="h-[30rem] rounded-3xl" />
        ))}
      </div>
    )
  }

  if (turfs.length === 0) {
    return <p className="text-muted-foreground">{empty}</p>
  }

  return (
    <div className={grid}>
      {turfs.map((turf) => (
        <TurfCard key={turf.id} turf={turf} match={matches?.[turf.id]} />
      ))}
    </div>
  )
}
