// A Turf's Reviews on its booking page: the list (newest first, "Load more"), and for a signed-in
// Player their own Review form, or "Play here to leave a review". Props: turf
import { REVIEW_TEXT_MAX, validateReview } from '@turftime/shared'
import { Loader2, Star } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import ErrorMessage from '@/components/ErrorMessage'
import RatingSummary from '@/components/RatingSummary'
import Stars from '@/components/Stars'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useAuthedApi } from '@/lib/useApi'
import { useSignInAgain } from '@/lib/useSignInAgain'
import { cn } from '@/lib/utils'

export default function ReviewsSection({ turf }) {
  const { user } = useAuth()
  const [version, setVersion] = useState(0)
  const { hash } = useLocation()
  // "Review this Turf" in My Bookings links here
  useEffect(() => {
    if (hash === '#reviews') document.getElementById('reviews')?.scrollIntoView()
  }, [hash])
  const reviewsPath = `/api/turfs/${encodeURIComponent(turf.id)}/reviews`

  return (
    <section id="reviews" aria-labelledby="reviews-title" className="mt-6 space-y-5 rounded-3xl bg-card p-5 shadow-sm ring-1 ring-foreground/5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="reviews-title" className="section-title">
          Reviews
        </h2>
        <RatingSummary turf={turf} />
      </div>
      {user && <OwnReview path={`${reviewsPath}/mine`} onSaved={() => setVersion((count) => count + 1)} />}
      <ReviewList path={reviewsPath} version={version} />
    </section>
  )
}

function ReviewList({ path, version }) {
  const [state, setState] = useState({ key: null, reviews: [], nextCursor: null, error: null })
  const [loadingMore, setLoadingMore] = useState(false)
  const key = `${path}|${version}`

  useEffect(() => {
    let ignore = false
    apiFetch(path).then(
      (data) => !ignore && setState({ key, reviews: data.reviews, nextCursor: data.nextCursor, error: null }),
      (error) => !ignore && setState({ key, reviews: [], nextCursor: null, error }),
    )
    return () => {
      ignore = true
    }
  }, [path, key])

  async function loadMore() {
    setLoadingMore(true)
    try {
      const data = await apiFetch(`${path}?cursor=${encodeURIComponent(state.nextCursor)}`)
      setState((previous) => ({ ...previous, reviews: [...previous.reviews, ...data.reviews], nextCursor: data.nextCursor }))
    } catch (error) {
      toast.error(error.message)
    } finally {
      setLoadingMore(false)
    }
  }

  if (state.key !== key) return <Skeleton className="h-24 rounded-2xl" role="status" aria-label="Loading reviews" />
  if (state.error) {
    return (
      <Alert variant="destructive">
        <AlertTitle>Reviews could not be loaded</AlertTitle>
        <AlertDescription>{state.error.message}</AlertDescription>
      </Alert>
    )
  }
  if (state.reviews.length === 0) return <p className="text-sm text-muted-foreground">No reviews yet.</p>

  return (
    <div className="space-y-4">
      <ul className="space-y-4">
        {state.reviews.map((review, index) => (
          <li key={index} className="space-y-1 border-b pb-4 last:border-b-0">
            <div className="flex flex-wrap items-center gap-2">
              <Stars rating={review.rating} />
              <span className="text-sm font-semibold">
                {review.firstName} · {review.month}
              </span>
            </div>
            {review.text && <p className="text-sm whitespace-pre-line">{review.text}</p>}
          </li>
        ))}
      </ul>
      {state.nextCursor && (
        <Button type="button" variant="outline" className="press" onClick={loadMore} disabled={loadingMore}>
          {loadingMore && <Loader2 className="animate-spin" />}
          Load more
        </Button>
      )}
    </div>
  )
}

function OwnReview({ path, onSaved }) {
  const { getIdToken } = useAuth()
  const signInAgain = useSignInAgain()
  const { data, error, refresh } = useAuthedApi(path)

  if (error) return <p className="text-sm text-muted-foreground">Your review could not be loaded.</p>
  if (!data) return <Skeleton className="h-24 rounded-2xl" />
  if (!data.canReview && !data.review) {
    return (
      <p className="rounded-2xl bg-muted p-3 text-sm">
        Play here to leave a review. Reviews come from Players whose Booking at this turf has finished.
      </p>
    )
  }

  // Keyed by what was saved, so the form reloads when the Review changes
  return (
    <ReviewForm
      key={data.review?.updatedAt ?? 'new'}
      review={data.review}
      canReview={data.canReview}
      save={async (body) => {
        await apiFetch(path, { method: 'PUT', body, token: await getIdToken() })
        refresh()
        onSaved()
      }}
      signInAgain={signInAgain}
    />
  )
}

function ReviewForm({ review, canReview, save, signInAgain }) {
  const [rating, setRating] = useState(review?.rating ?? 0)
  const [text, setText] = useState(review?.text ?? '')
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const handleSubmit = useCallback(
    async (event) => {
      event.preventDefault()
      const found = validateReview({ rating, text })
      setErrors(found)
      if (Object.keys(found).length > 0) return
      setSaving(true)
      try {
        await save({ rating, text: text.trim() })
        toast.success(review ? 'Review updated' : 'Thanks for your review')
      } catch (error) {
        if (error.status === 401) {
          toast.error(error.message)
          await signInAgain()
        } else if (error.status === 400) setErrors(error.fields)
        else toast.error(error.message)
      } finally {
        setSaving(false)
      }
    },
    [rating, text, save, review, signInAgain],
  )

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-3 rounded-2xl bg-muted p-4">
      <h3 className="font-bold">{review ? 'Your review' : 'Review this turf'}</h3>
      {review?.hidden && (
        <Alert>
          <AlertTitle>Hidden</AlertTitle>
          <AlertDescription>
            An Admin has hidden your review, so other Players can&apos;t see it. Editing it won&apos;t change that.
          </AlertDescription>
        </Alert>
      )}
      {!canReview && <p className="text-sm text-muted-foreground">You can&apos;t change this review right now.</p>}
      <fieldset className="space-y-1.5">
        <legend className="text-sm font-medium">Rating</legend>
        <div className="flex gap-1">
          {[1, 2, 3, 4, 5].map((value) => (
            <button
              key={value}
              type="button"
              onClick={() => setRating(value)}
              aria-pressed={rating === value}
              aria-label={`${value} ${value === 1 ? 'star' : 'stars'}`}
              disabled={!canReview}
              className="press rounded-full p-1"
            >
              <Star className={cn('size-7', value <= rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/50')} aria-hidden="true" />
            </button>
          ))}
        </div>
        <ErrorMessage>{errors.rating}</ErrorMessage>
      </fieldset>
      <div className="space-y-1.5">
        <Label htmlFor="review-text">Your thoughts (optional)</Label>
        <Textarea
          id="review-text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={REVIEW_TEXT_MAX + 50}
          disabled={!canReview}
          placeholder="Floodlights, pitch, changing room…"
        />
        <p className="text-xs text-muted-foreground tabular-nums">
          {text.trim().length} / {REVIEW_TEXT_MAX}
        </p>
        <ErrorMessage>{errors.text}</ErrorMessage>
      </div>
      <Button type="submit" className="press" disabled={saving || !canReview}>
        {saving && <Loader2 className="animate-spin" />}
        {review ? 'Update review' : 'Post review'}
      </Button>
    </form>
  )
}
