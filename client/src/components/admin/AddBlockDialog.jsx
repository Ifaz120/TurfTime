// Takes hours on one Turf off sale, with the same checks the server makes.
// Props: open, date and turfId (what the dashboard shows, as starting values),
// turfs (every Turf), onClose, onAdded
import {
  BLOCK_REASON_MAX,
  checkBlockRange,
  CLOSING_HOUR,
  formatHour,
  formatTimeRange,
  getBlockReasonProblem,
  getChattogramToday,
  hasBlockStarted,
  OPENING_HOUR,
  SLOT_HOURS,
} from '@turftime/shared'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import ErrorMessage from '@/components/ErrorMessage'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useNow } from '@/lib/useNow'
import { useSignInAgain } from '@/lib/useSignInAgain'
import { cn } from '@/lib/utils'

export default function AddBlockDialog({ open, date, turfId, turfs, onClose, onAdded }) {
  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent>
        {/* Mounted only while open, so each Block starts from the dashboard's date and Turf */}
        {open && <BlockForm date={date} turfId={turfId} turfs={turfs} onClose={onClose} onAdded={onAdded} />}
      </DialogContent>
    </Dialog>
  )
}

function BlockForm({ date: shownDate, turfId: shownTurfId, turfs, onClose, onAdded }) {
  const { getIdToken } = useAuth()
  const signInAgain = useSignInAgain()
  const now = useNow()
  const today = getChattogramToday(now)
  // Blocking a deactivated Turf is pointless: Players can't book it anyway
  const bookable = turfs.filter((turf) => turf.active)

  const [turfId, setTurfId] = useState(bookable.some((turf) => turf.id === shownTurfId) ? shownTurfId : '')
  const [date, setDate] = useState(shownDate < today ? today : shownDate)
  const [wholeDay, setWholeDay] = useState(false)
  const [startHour, setStartHour] = useState(null)
  const [hours, setHours] = useState(1)
  const [reason, setReason] = useState('')
  const [errors, setErrors] = useState({})
  const [clash, setClash] = useState('')
  const [saving, setSaving] = useState(false)

  // The same check the server makes; for a whole day it also works out the hours
  const { range, problem: rangeProblem } = checkBlockRange({ date, startHour, hours, wholeDay, now })
  // Never more hours than are left before midnight
  const hourChoices = Array.from({ length: startHour === null ? 1 : CLOSING_HOUR - startHour }, (_, index) => index + 1)

  function changeStart(value) {
    const hour = Number(value)
    setStartHour(hour)
    setHours((current) => Math.min(current, CLOSING_HOUR - hour))
    setErrors({ ...errors, slot: undefined })
  }

  function check() {
    const found = {}
    if (!turfId) found.turfId = 'Pick a Turf.'
    if (!wholeDay && startHour === null) found.slot = 'Pick a start time.'
    else if (rangeProblem) found.slot = rangeProblem
    const reasonProblem = getBlockReasonProblem(reason)
    if (reasonProblem) found.reason = reasonProblem
    return found
  }

  async function handleSubmit(event) {
    event.preventDefault()
    const found = check()
    setErrors(found)
    setClash('')
    if (Object.keys(found).length > 0) return

    setSaving(true)
    try {
      const body = { turfId, date, reason, ...(wholeDay ? { wholeDay: true } : { startHour, hours }) }
      const { block } = await apiFetch('/api/admin/blocks', { method: 'POST', body, token: await getIdToken() })
      toast.success(`Blocked ${formatTimeRange(block.startHour, block.hours)}. Players see it as Unavailable.`)
      onAdded(block)
      onClose()
    } catch (error) {
      if (error.status === 401) {
        await signInAgain()
      } else if (error.code === 'SLOTS_TAKEN') {
        setClash(error.message)
      } else if (error.status === 400 && Object.keys(error.fields).length > 0) {
        setErrors(error.fields)
      } else {
        toast.error(error.message)
      }
    } finally {
      setSaving(false)
    }
  }

  const modeButton = (value, label) => (
    <button
      type="button"
      onClick={() => {
        setWholeDay(value)
        setErrors({ ...errors, slot: undefined })
      }}
      aria-pressed={wholeDay === value}
      className={cn(
        'press h-9 rounded-full text-sm font-semibold',
        wholeDay === value && 'bg-card shadow-sm ring-1 ring-foreground/10',
      )}
    >
      {label}
    </button>
  )

  return (
    <form onSubmit={handleSubmit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Block time</DialogTitle>
        <DialogDescription>
          Players see these hours as Unavailable and can't book them. Only Admins see the reason.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="block-turf">Turf</Label>
          <Select value={turfId} onValueChange={(value) => setTurfId(value)}>
            <SelectTrigger id="block-turf" className="w-full" aria-invalid={Boolean(errors.turfId)}>
              <SelectValue placeholder="Pick a Turf" />
            </SelectTrigger>
            <SelectContent>
              {bookable.map((turf) => (
                <SelectItem key={turf.id} value={turf.id}>
                  {turf.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <ErrorMessage>{errors.turfId}</ErrorMessage>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="block-date">Date</Label>
          <Input
            id="block-date"
            type="date"
            min={today}
            value={date}
            onChange={(event) => {
              if (!event.target.value) return
              setDate(event.target.value)
              setStartHour(null)
            }}
          />
        </div>
      </div>

      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-1 rounded-full bg-muted p-1">
          {modeButton(false, 'Some hours')}
          {modeButton(true, 'Whole day')}
        </div>
        {wholeDay ? (
          <p className="text-sm text-muted-foreground">
            {range
              ? `${formatTimeRange(range.startHour, range.hours)}${range.startHour > OPENING_HOUR ? ', the hours still to come' : ''}.`
              : rangeProblem}
          </p>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="block-start">From</Label>
              <Select value={startHour === null ? '' : String(startHour)} onValueChange={changeStart}>
                <SelectTrigger id="block-start" className="w-full" aria-invalid={Boolean(errors.slot)}>
                  <SelectValue placeholder="Start time" />
                </SelectTrigger>
                <SelectContent>
                  {SLOT_HOURS.filter((hour) => !hasBlockStarted({ date, startHour: hour }, now)).map((hour) => (
                    <SelectItem key={hour} value={String(hour)}>
                      {formatHour(hour)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="block-hours">For</Label>
              <Select value={String(hours)} onValueChange={(value) => setHours(Number(value))} disabled={startHour === null}>
                <SelectTrigger id="block-hours" className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {hourChoices.map((count) => (
                    <SelectItem key={count} value={String(count)}>
                      {count} {count === 1 ? 'hour' : 'hours'}
                      {startHour !== null && `, to ${formatHour(startHour + count)}`}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        )}
        <ErrorMessage>{errors.slot}</ErrorMessage>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="block-reason">Reason, for Admins only</Label>
        <Textarea
          id="block-reason"
          rows={2}
          maxLength={BLOCK_REASON_MAX}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          aria-invalid={Boolean(errors.reason)}
          aria-describedby="block-reason-hint"
          placeholder="For example: pitch resurfacing."
        />
        <p id="block-reason-hint" className="flex justify-between gap-3 text-xs">
          <span className="text-destructive" role={errors.reason ? 'alert' : undefined}>
            {errors.reason}
          </span>
          <span className="text-muted-foreground tabular-nums">
            {reason.trim().length}/{BLOCK_REASON_MAX}
          </span>
        </p>
      </div>

      {clash && (
        <Alert variant="destructive">
          <AlertDescription>{clash}</AlertDescription>
        </Alert>
      )}

      <DialogFooter>
        <Button type="button" variant="outline" className="press" onClick={onClose}>
          Back
        </Button>
        <Button type="submit" className="press" disabled={saving}>
          {saving && <Loader2 className="animate-spin" />}
          Block time
        </Button>
      </DialogFooter>
    </form>
  )
}
