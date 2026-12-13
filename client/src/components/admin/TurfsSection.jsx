// The Turfs a person manages (every one for an Admin, their own for a Turf owner), active or
// deactivated, with edit, deactivate and reactivate. Only an Admin adds Turfs and assigns owners.
// Turfs are never deleted. Props: isAdmin
import { formatTaka } from '@turftime/shared'
import { MapPin, Plus, Users } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import OwnersDialog from '@/components/admin/OwnersDialog'
import TurfFormDialog from '@/components/admin/TurfFormDialog'
import TurfImage from '@/components/TurfImage'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useAuthedApi } from '@/lib/useApi'
import { useSignInAgain } from '@/lib/useSignInAgain'

export default function TurfsSection({ isAdmin }) {
  const { getIdToken } = useAuth()
  const signInAgain = useSignInAgain()
  const { data, error, refresh } = useAuthedApi('/api/admin/turfs')
  const turfs = data?.turfs ?? null
  // The form is open with { turf } to edit one, or { turf: null } to add one
  const [form, setForm] = useState(null)
  const [busyId, setBusyId] = useState(null)
  const [ownersOf, setOwnersOf] = useState(null)

  async function setActive(turf, active) {
    setBusyId(turf.id)
    try {
      await apiFetch(`/api/admin/turfs/${turf.id}`, {
        method: 'PATCH',
        body: { active },
        token: await getIdToken(),
      })
      if (active) toast.success(`${turf.name} is bookable again.`)
      else {
        toast.success(`${turf.name} is deactivated. Players can't see or book it; its Bookings stay.`, {
          action: { label: 'Undo', onClick: () => setActive(turf, true) },
        })
      }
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
          <AlertTitle>Could not load Turfs</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      )
    }
    if (!turfs) return <Skeleton className="h-48 rounded-3xl" />

    return (
      <ul className="divide-y rounded-3xl border">
        {turfs.map((turf) => (
          <li key={turf.id} className="flex flex-wrap items-center gap-4 p-4">
            <TurfImage
              src={turf.image}
              alt=""
              className={`aspect-3/2 w-24 shrink-0 rounded-xl ${turf.active ? '' : 'opacity-50 grayscale'}`}
            />
            <div className="min-w-48 flex-1 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-bold">{turf.name}</h3>
                {turf.active ? <Badge>Active</Badge> : <Badge variant="secondary">Deactivated</Badge>}
              </div>
              <p className="flex items-center gap-1 text-sm text-muted-foreground">
                <MapPin className="size-3.5" aria-hidden="true" />
                {turf.location}
              </p>
              <p className="text-sm tabular-nums">
                {turf.sports.join(' and ')} · Day {formatTaka(turf.dayRate)} · Peak {formatTaka(turf.peakRate)}
              </p>
              <p className="text-xs text-muted-foreground">id {turf.id}</p>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" size="sm" className="press" onClick={() => setForm({ turf })}>
                Edit
              </Button>
              {isAdmin && (
                <Button variant="outline" size="sm" className="press" onClick={() => setOwnersOf(turf)}>
                  <Users /> Owners
                </Button>
              )}
              <Button
                variant={turf.active ? 'ghost' : 'outline'}
                size="sm"
                className="press"
                disabled={busyId === turf.id}
                onClick={() => setActive(turf, !turf.active)}
              >
                {turf.active ? 'Deactivate' : 'Reactivate'}
              </Button>
            </div>
          </li>
        ))}
      </ul>
    )
  }

  return (
    <section className="space-y-5" aria-label="Turfs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-prose text-sm text-muted-foreground">
          A deactivated Turf is hidden from Players and takes no new Bookings. Its existing Bookings stay valid.
        </p>
        {isAdmin && (
          <Button className="press" onClick={() => setForm({ turf: null })}>
            <Plus /> Add Turf
          </Button>
        )}
      </div>
      {renderList()}
      {isAdmin && <OwnersDialog turf={ownersOf} onClose={() => setOwnersOf(null)} />}
      {form && (
        <TurfFormDialog
          key={form.turf?.id ?? 'new'}
          turf={form.turf}
          open
          onClose={() => setForm(null)}
          onSaved={() => {
            setForm(null)
            refresh()
          }}
        />
      )}
    </section>
  )
}
