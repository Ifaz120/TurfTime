// The Reviews a person can see: every Review for an Admin, those of their own Turfs for a Turf owner,
// filtered by Turf and by hidden or visible. Only an Admin can hide a Review that breaks the rules
// (it leaves public view and the average) and unhide it. Reviews are never deleted.
// Props: canModerate
import { useState } from 'react'
import { toast } from 'sonner'
import Stars from '@/components/Stars'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useAuthedApi } from '@/lib/useApi'
import { useSignInAgain } from '@/lib/useSignInAgain'

const ALL = 'all'

export default function ReviewsSection({ canModerate }) {
  const { getIdToken } = useAuth()
  const signInAgain = useSignInAgain()
  const [turfId, setTurfId] = useState(ALL)
  const [visibility, setVisibility] = useState(ALL) // all | visible | hidden
  const [busyId, setBusyId] = useState(null)

  const turfs = useAuthedApi('/api/admin/turfs').data?.turfs
  const query = new URLSearchParams()
  if (turfId !== ALL) query.set('turfId', turfId)
  if (visibility !== ALL) query.set('hidden', String(visibility === 'hidden'))
  const { data, error, refresh } = useAuthedApi(`/api/admin/reviews?${query}`)

  async function setHidden(review, hide) {
    setBusyId(review.id)
    try {
      await apiFetch(`/api/admin/reviews/${review.id}/${hide ? 'hide' : 'unhide'}`, {
        method: 'POST',
        token: await getIdToken(),
      })
      toast.success(hide ? 'Review hidden from Players' : 'Review is visible again')
    } catch (failure) {
      if (failure.status === 401) {
        await signInAgain()
        return
      }
      toast.error(failure.message)
    } finally {
      setBusyId(null)
      refresh()
    }
  }

  function renderList() {
    if (error) {
      return (
        <Alert variant="destructive">
          <AlertTitle>Could not load Reviews</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )
    }
    if (!data) return <Skeleton className="h-40 rounded-3xl" role="status" aria-label="Loading reviews" />
    if (data.reviews.length === 0) return <p className="text-muted-foreground">No reviews match.</p>

    return (
      <ul className="space-y-3">
        {data.reviews.map((review) => (
          <li key={review.id} className="space-y-2 rounded-3xl bg-card p-4 shadow-sm ring-1 ring-foreground/5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2">
                <Stars rating={review.rating} />
                <span className="text-sm font-semibold">{review.reviewer}</span>
                <span className="text-sm text-muted-foreground">on {review.turfName}</span>
                {review.hidden && <Badge variant="destructive">Hidden</Badge>}
              </div>
              {canModerate && (
                <Button
                  type="button"
                  size="sm"
                  variant={review.hidden ? 'outline' : 'destructive'}
                  className="press"
                  disabled={busyId === review.id}
                  onClick={() => setHidden(review, !review.hidden)}
                >
                  {review.hidden ? 'Unhide' : 'Hide'}
                </Button>
              )}
            </div>
            {review.text && <p className="text-sm whitespace-pre-line">{review.text}</p>}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 sm:max-w-xl">
        <div className="space-y-1.5">
          <Label htmlFor="reviews-turf">Turf</Label>
          <Select value={turfId} onValueChange={setTurfId}>
            <SelectTrigger id="reviews-turf" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All turfs</SelectItem>
              {(turfs ?? []).map((turf) => (
                <SelectItem key={turf.id} value={turf.id}>
                  {turf.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="reviews-visibility">Show</Label>
          <Select value={visibility} onValueChange={setVisibility}>
            <SelectTrigger id="reviews-visibility" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>All reviews</SelectItem>
              <SelectItem value="visible">Visible only</SelectItem>
              <SelectItem value="hidden">Hidden only</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
      {renderList()}
    </div>
  )
}
