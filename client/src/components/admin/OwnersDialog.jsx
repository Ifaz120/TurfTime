// An Admin's tool for a Turf's owners: see them, add one by email, remove one.
// A Turf owner runs only the Turfs that list them. Props: turf (null when closed), onClose
import { Loader2, UserMinus } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import ErrorMessage from '@/components/ErrorMessage'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useAuthedApi } from '@/lib/useApi'
import { useSignInAgain } from '@/lib/useSignInAgain'

export default function OwnersDialog({ turf, onClose }) {
  // Keeps the Turf on screen while the dialog animates closed
  const [shown, setShown] = useState(turf)
  if (turf && turf !== shown) setShown(turf)

  return (
    <Dialog open={turf !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {shown && <OwnersList turf={shown} />}
      </DialogContent>
    </Dialog>
  )
}

function OwnersList({ turf }) {
  const { getIdToken } = useAuth()
  const signInAgain = useSignInAgain()
  const path = `/api/admin/turfs/${turf.id}/owners`
  const { data, error, refresh } = useAuthedApi(path)
  const [email, setEmail] = useState('')
  const [problem, setProblem] = useState('')
  const [busy, setBusy] = useState(false)

  async function change(request) {
    setBusy(true)
    try {
      await apiFetch(path + request.suffix, { method: request.method, body: request.body, token: await getIdToken() })
      return true
    } catch (failure) {
      if (failure.status === 401) {
        await signInAgain()
      } else if (failure.status === 400) {
        setProblem(failure.fields?.email ?? failure.message)
      } else {
        toast.error(failure.message)
      }
      return false
    } finally {
      setBusy(false)
    }
  }

  async function handleAdd(event) {
    event.preventDefault()
    setProblem('')
    if (!email.trim()) {
      setProblem('Enter their email.')
      return
    }
    if (await change({ method: 'POST', suffix: '', body: { email } })) {
      toast.success(`${email.trim()} now runs ${turf.name}.`)
      setEmail('')
      refresh()
    }
  }

  async function handleRemove(owner) {
    if (await change({ method: 'DELETE', suffix: `/${owner.uid}` })) {
      toast.success(`${owner.name || owner.email} no longer runs ${turf.name}.`)
      refresh()
    }
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Owners of {turf.name}</DialogTitle>
        <DialogDescription>
          A Turf owner manages this Turf&apos;s Bookings, Blocks, details and totals, and can read its Reviews.
          They must have signed in to TurfTime once.
        </DialogDescription>
      </DialogHeader>

      {error ? (
        <ErrorMessage>{error.message}</ErrorMessage>
      ) : !data ? (
        <Skeleton className="h-16 rounded-2xl" />
      ) : data.owners.length === 0 ? (
        <p className="text-sm text-muted-foreground">No owners yet.</p>
      ) : (
        <ul className="divide-y rounded-2xl border">
          {data.owners.map((owner) => (
            <li key={owner.uid} className="flex items-center justify-between gap-3 p-3">
              <div className="min-w-0">
                <p className="truncate font-semibold">{owner.name || owner.email}</p>
                <p className="truncate text-sm text-muted-foreground">{owner.email}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="press"
                disabled={busy}
                onClick={() => handleRemove(owner)}
              >
                <UserMinus />
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}

      <form onSubmit={handleAdd} noValidate className="space-y-2">
        <Label htmlFor="owner-email">Add an owner by email</Label>
        <div className="flex gap-2">
          <Input
            id="owner-email"
            type="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value)
              setProblem('')
            }}
            placeholder="name@example.com"
            aria-invalid={Boolean(problem)}
            aria-describedby={problem ? 'owner-email-error' : undefined}
          />
          <Button type="submit" className="press" disabled={busy}>
            {busy && <Loader2 className="animate-spin" />}
            Add
          </Button>
        </div>
        <ErrorMessage id="owner-email-error">{problem}</ErrorMessage>
      </form>
    </>
  )
}
