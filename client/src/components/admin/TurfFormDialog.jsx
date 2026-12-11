// Adds a Turf, or edits one, with the same checks the server makes.
// Props: turf (the Turf to edit, null to add one), open, onClose, onSaved(turf)
import { DESCRIPTION_MAX, isWebLink, makeTurfId, SPORTS, TURF_FIELDS, validateTurfDetails } from '@turftime/shared'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import ErrorMessage from '@/components/ErrorMessage'
import FormField from '@/components/FormField'
import TurfImage from '@/components/TurfImage'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useSignInAgain } from '@/lib/useSignInAgain'

// The form holds every Turf field as text, except sports (a list) and amenities,
// which it holds as one comma-separated line
function toForm(turf) {
  const values = Object.fromEntries(TURF_FIELDS.map((field) => [field, turf ? String(turf[field] ?? '') : '']))
  values.sports = turf ? turf.sports : []
  values.amenities = turf ? turf.amenities.join(', ') : ''
  return values
}

function toDetails(values) {
  const amenities = values.amenities
    .split(',')
    .map((amenity) => amenity.trim())
    .filter(Boolean)
  return { ...values, amenities }
}

export default function TurfFormDialog({ turf, open, onClose, onSaved }) {
  const { getIdToken } = useAuth()
  const signInAgain = useSignInAgain()
  const [values, setValues] = useState(() => toForm(turf))
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)
  const isNew = !turf

  function change(field, value) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  function toggleSport(sport) {
    change('sports', values.sports.includes(sport) ? values.sports.filter((s) => s !== sport) : [...values.sports, sport])
  }

  function inputProps(field) {
    return {
      id: `turf-${field}`,
      value: values[field],
      onChange: (event) => change(field, event.target.value),
      'aria-invalid': Boolean(errors[field]),
      'aria-describedby': errors[field] ? `turf-${field}-error` : undefined,
    }
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const details = toDetails(values)
    const found = validateTurfDetails(details, { isNew })
    setErrors(found)
    if (Object.keys(found).length > 0) return

    setSaving(true)
    try {
      const { turf: saved } = await apiFetch(isNew ? '/api/admin/turfs' : `/api/admin/turfs/${turf.id}`, {
        method: isNew ? 'POST' : 'PATCH',
        body: details,
        token: await getIdToken(),
      })
      toast.success(isNew ? `${saved.name} added. Players can book it now.` : `${saved.name} saved.`)
      onSaved(saved)
    } catch (error) {
      if (error.status === 401) {
        await signInAgain()
        return
      }
      if (error.code === 'TURF_EXISTS') setErrors({ name: error.message })
      else if (error.fields) setErrors(error.fields)
      else toast.error(error.message)
    } finally {
      setSaving(false)
    }
  }

  const newId = makeTurfId(values.name)

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-2xl">
        <form onSubmit={handleSubmit} noValidate className="grid gap-5">
          <DialogHeader>
            <DialogTitle>{isNew ? 'Add a Turf' : `Edit ${turf.name}`}</DialogTitle>
            <DialogDescription>
              {isNew
                ? 'It becomes bookable as soon as you add it.'
                : "Changes apply to new Bookings only: existing ones keep their price and Turf name."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Name" id="turf-name" error={errors.name}>
              <Input {...inputProps('name')} placeholder="GEC Circle Turf" />
              <p className="text-xs text-muted-foreground">
                {isNew ? `Turf id: ${newId || '…'} (made from the name, never changes)` : `Turf id: ${turf.id}`}
              </p>
            </FormField>
            <FormField label="Location" id="turf-location" error={errors.location}>
              <Input {...inputProps('location')} placeholder="GEC Circle, Chattogram" />
            </FormField>
          </div>

          <fieldset aria-describedby={errors.sports ? 'turf-sports-error' : undefined}>
            <legend className="mb-2 text-sm font-medium">Sports</legend>
            <div className="flex gap-2">
              {SPORTS.map((sport) => (
                <Button
                  key={sport}
                  type="button"
                  variant={values.sports.includes(sport) ? 'default' : 'outline'}
                  className="press"
                  aria-pressed={values.sports.includes(sport)}
                  onClick={() => toggleSport(sport)}
                >
                  {sport}
                </Button>
              ))}
            </div>
            <div className="mt-1.5">
              <ErrorMessage id="turf-sports-error">{errors.sports}</ErrorMessage>
            </div>
          </fieldset>

          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Day rate (Taka per hour)" id="turf-dayRate" error={errors.dayRate}>
              <Input {...inputProps('dayRate')} type="number" inputMode="numeric" min={1} step={1} />
            </FormField>
            <FormField label="Peak rate (Taka per hour)" id="turf-peakRate" error={errors.peakRate}>
              <Input {...inputProps('peakRate')} type="number" inputMode="numeric" min={1} step={1} />
            </FormField>
          </div>

          <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
            <FormField label="Image link" id="turf-image" error={errors.image}>
              <Input {...inputProps('image')} type="url" placeholder="https://…" />
            </FormField>
            <div className="space-y-1.5">
              <p className="text-sm font-medium">Preview</p>
              {isWebLink(values.image) ? (
                <TurfImage
                  key={values.image}
                  src={values.image.trim()}
                  alt="Preview of the Turf image"
                  className="aspect-3/2 w-full rounded-xl"
                />
              ) : (
                <div className="flex aspect-3/2 w-full items-center justify-center rounded-xl border-2 border-dashed text-xs text-muted-foreground">
                  No image yet
                </div>
              )}
            </div>
          </div>

          <FormField label="Description (optional)" id="turf-description" error={errors.description}>
            <Textarea {...inputProps('description')} rows={3} maxLength={DESCRIPTION_MAX} />
          </FormField>

          <FormField label="Amenities, separated by commas" id="turf-amenities" error={errors.amenities}>
            <Input {...inputProps('amenities')} placeholder="Floodlights, Parking, Changing room" />
          </FormField>

          <DialogFooter>
            <Button type="button" variant="outline" className="press" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" className="press" disabled={saving}>
              {saving && <Loader2 className="animate-spin" />}
              {isNew ? 'Add Turf' : 'Save changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
