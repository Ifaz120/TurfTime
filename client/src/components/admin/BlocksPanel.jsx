// The Blocks on the day the dashboard shows, with their reasons, beside that day's Bookings.
// An Admin adds Blocks here and removes them until they start.
// Props: date, turfId (null for every Turf), turfs (every Turf, or null while loading)
import { formatTimeRange, hasBlockStarted } from '@turftime/shared'
import { Ban, Loader2, Plus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import AddBlockDialog from '@/components/admin/AddBlockDialog'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useAuthedApi } from '@/lib/useApi'
import { useNow } from '@/lib/useNow'
import { useSignInAgain } from '@/lib/useSignInAgain'

export default function BlocksPanel({ date, turfId, turfs }) {
  const { getIdToken } = useAuth()
  const signInAgain = useSignInAgain()
  const now = useNow()
  const query = new URLSearchParams({ date })
  if (turfId) query.set('turfId', turfId)
  const { data, error, refresh } = useAuthedApi(`/api/admin/blocks?${query}`)
  const [adding, setAdding] = useState(false)
  const [removingId, setRemovingId] = useState(null)
  const blocks = data?.blocks ?? null

  const turfName = (id) => turfs?.find((turf) => turf.id === id)?.name ?? id

  async function remove(block) {
    setRemovingId(block.id)
    try {
      await apiFetch(`/api/admin/blocks/${block.id}`, { method: 'DELETE', token: await getIdToken() })
      toast.success(`${formatTimeRange(block.startHour, block.hours)} is open for booking again.`)
    } catch (failure) {
      if (failure.status === 401) {
        await signInAgain()
        return
      }
      toast.error(failure.message)
    } finally {
      setRemovingId(null)
      refresh()
    }
  }

  function renderList() {
    if (error) {
      return (
        <Alert variant="destructive">
          <AlertTitle>Could not load Blocks</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )
    }
    if (!blocks) return <Skeleton className="h-14 rounded-2xl" />
    if (blocks.length === 0) return <p className="text-sm text-muted-foreground">No Blocks on this day.</p>
    return (
      <ul className="divide-y rounded-2xl border">
        {blocks.map((block) => (
          <li key={block.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-3 text-sm">
            <span className="font-semibold whitespace-nowrap tabular-nums">
              {formatTimeRange(block.startHour, block.hours)}
            </span>
            <span>{turfName(block.turfId)}</span>
            <span className="min-w-0 flex-1 text-muted-foreground">{block.reason}</span>
            {!hasBlockStarted(block, now) && (
              <Button
                variant="outline"
                size="sm"
                className="press"
                disabled={removingId === block.id}
                onClick={() => remove(block)}
                aria-label={`Remove the Block at ${formatTimeRange(block.startHour, block.hours)} on ${turfName(block.turfId)}`}
              >
                {removingId === block.id && <Loader2 className="animate-spin" />}
                Remove
              </Button>
            )}
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className="space-y-3" aria-label="Blocks">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-semibold">
          <Ban className="size-4 text-muted-foreground" aria-hidden="true" />
          Blocks
        </h3>
        <Button variant="outline" size="sm" className="press" onClick={() => setAdding(true)} disabled={!turfs}>
          <Plus />
          Block time
        </Button>
      </div>
      {renderList()}
      <AddBlockDialog
        open={adding}
        date={date}
        turfId={turfId}
        turfs={turfs ?? []}
        onClose={() => setAdding(false)}
        onAdded={refresh}
      />
    </section>
  )
}
