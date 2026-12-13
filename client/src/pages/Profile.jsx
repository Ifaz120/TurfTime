import { validateProfile } from '@turftime/shared'
import { KeyRound, Loader2, Trophy } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import FormField from '@/components/FormField'
import PageWrapper from '@/components/PageWrapper'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useAuthedApi } from '@/lib/useApi'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { useSignInAgain } from '@/lib/useSignInAgain'

const panel = 'rounded-3xl bg-card p-5 shadow-sm ring-1 ring-foreground/5'

export default function Profile() {
  useDocumentTitle('Profile')
  const { data, error } = useAuthedApi('/api/me')

  return (
    <PageWrapper title="Your profile" subtitle="Your details pre-fill the booking form.">
      {error ? (
        <Alert variant="destructive">
          <AlertTitle>Your profile could not be loaded</AlertTitle>
          <AlertDescription>{error.message}</AlertDescription>
        </Alert>
      ) : !data ? (
        <Skeleton className="h-72 rounded-3xl" role="status" aria-label="Loading your profile" />
      ) : (
        <div className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
          <div className="space-y-6">
            <ProfileForm me={data.user} />
            <PasswordSection />
          </div>
          <SummaryCard />
        </div>
      )}
    </PageWrapper>
  )
}

function ProfileForm({ me }) {
  const { user, getIdToken, updateDisplayName } = useAuth()
  const signInAgain = useSignInAgain()
  const [values, setValues] = useState({ name: me.name, phone: me.phone })
  const [saved, setSaved] = useState({ name: me.name, phone: me.phone })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

  const changed = values.name.trim() !== saved.name || values.phone.trim() !== saved.phone

  function handleChange(field, value) {
    setValues({ ...values, [field]: value })
    setErrors({ ...errors, [field]: undefined })
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = validateProfile(values)
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    try {
      const { user: updated } = await apiFetch('/api/me', {
        method: 'PATCH',
        token: await getIdToken(),
        body: { name: values.name.trim(), phone: values.phone.trim() },
      })
      setSaved({ name: updated.name, phone: updated.phone })
      setValues({ name: updated.name, phone: updated.phone })
      toast.success('Profile saved')
      // The profile is saved either way; this only keeps the navigation's name in step
      await updateDisplayName(updated.name).catch((failure) => console.error('Could not update the display name:', failure))
    } catch (error) {
      if (error.status === 401) {
        toast.error(error.message)
        await signInAgain()
      } else if (error.status === 400) {
        setErrors(error.fields)
      } else {
        console.error('Could not save the profile:', error)
        toast.error(error.message)
      }
    } finally {
      setSaving(false)
    }
  }

  const name = values.name || me.email

  return (
    <form onSubmit={handleSubmit} noValidate className={`${panel} space-y-5`}>
      <div className="flex items-center gap-4">
        <Avatar className="size-14">
          <AvatarImage src={user?.photoURL || undefined} alt="" />
          <AvatarFallback className="bg-primary text-lg font-bold text-primary-foreground">
            {name.charAt(0).toUpperCase()}
          </AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h2 className="section-title truncate">{saved.name || 'Your details'}</h2>
          <p className="truncate text-sm text-muted-foreground">{me.email}</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Full name" id="name" error={errors.name}>
          <Input
            id="name"
            value={values.name}
            onChange={(event) => handleChange('name', event.target.value)}
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'name-error' : undefined}
          />
        </FormField>
        <FormField label="Phone number (optional)" id="phone" error={errors.phone}>
          <Input
            id="phone"
            type="tel"
            value={values.phone}
            onChange={(event) => handleChange('phone', event.target.value)}
            autoComplete="tel"
            placeholder="01712345678"
            aria-invalid={Boolean(errors.phone)}
            aria-describedby={errors.phone ? 'phone-error' : undefined}
          />
        </FormField>
      </div>
      <p className="text-sm text-muted-foreground">
        Changes apply to new Bookings only. Your existing Bookings keep the details they were made with.
      </p>
      <Button type="submit" size="lg" className="press" disabled={saving || !changed}>
        {saving && <Loader2 className="animate-spin" />}
        {saving ? 'Saving…' : 'Save changes'}
      </Button>
    </form>
  )
}

function PasswordSection() {
  const { user, sendPasswordReset } = useAuth()
  const [sending, setSending] = useState(false)

  async function handleReset() {
    setSending(true)
    try {
      await sendPasswordReset()
      toast.success(`Password reset email sent to ${user.email}`)
    } catch (error) {
      console.error('Could not send the password reset email:', error)
      toast.error('Could not send the email. Please try again in a moment.')
    } finally {
      setSending(false)
    }
  }

  return (
    <section className={`${panel} space-y-3`}>
      <h2 className="section-title flex items-center gap-2">
        <KeyRound className="size-5" aria-hidden="true" />
        Password
      </h2>
      {user?.hasPassword ? (
        <>
          <p className="text-sm text-muted-foreground">We&apos;ll email you a link to choose a new password.</p>
          <Button type="button" variant="outline" className="press" onClick={handleReset} disabled={sending}>
            {sending && <Loader2 className="animate-spin" />}
            Send password reset email
          </Button>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">
          You sign in with Google, so Google manages your password.
        </p>
      )}
    </section>
  )
}

function SummaryCard() {
  const { data, error } = useAuthedApi('/api/me/summary')

  return (
    <section className={`${panel} space-y-3`} aria-live="polite">
      <h2 className="section-title flex items-center gap-2">
        <Trophy className="size-5" aria-hidden="true" />
        Your games
      </h2>
      {error ? (
        <p className="text-sm text-muted-foreground">Your summary could not be loaded.</p>
      ) : !data ? (
        <Skeleton className="h-20 rounded-2xl" />
      ) : data.playedBookings === 0 ? (
        <p className="text-sm text-muted-foreground">
          No games played yet. Once you&apos;ve played a Booking, your total and favourite turf show up here.
        </p>
      ) : (
        <dl className="grid gap-3 text-sm">
          <div className="rounded-2xl bg-muted p-3">
            <dt className="text-muted-foreground">Played Bookings</dt>
            <dd className="text-2xl font-extrabold tabular-nums">{data.playedBookings}</dd>
          </div>
          <div className="rounded-2xl bg-muted p-3">
            <dt className="text-muted-foreground">Favourite turf</dt>
            <dd className="font-bold">{data.favouriteTurf.name}</dd>
          </div>
        </dl>
      )}
    </section>
  )
}
