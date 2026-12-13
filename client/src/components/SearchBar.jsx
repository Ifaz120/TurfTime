// "When do you want to play?" Props: value ({ date, startHour, hours }), now, onChange, onClear.
// startHour is null until a time is chosen; with none chosen the Turfs page behaves as usual.
import { Search, X } from 'lucide-react'
import { formatDate, formatHour, getNext7Days, getSearchStartHours, MAX_BOOKING_HOURS } from '@turftime/shared'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'

const NO_TIME = 'any'
const HOUR_CHOICES = Array.from({ length: MAX_BOOKING_HOURS }, (_, index) => index + 1)

export default function SearchBar({ value, now, onChange, onClear }) {
  const days = getNext7Days(now)
  const startHours = getSearchStartHours({ date: value.date, hours: value.hours, now })

  return (
    <section
      aria-labelledby="search-title"
      className="mb-6 rounded-3xl bg-card p-5 shadow-sm ring-1 ring-foreground/5"
    >
      <h2 id="search-title" className="section-title mb-3 flex items-center gap-2">
        <Search className="size-5" aria-hidden="true" />
        When do you want to play?
      </h2>
      <div className="grid gap-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
        <div className="space-y-1.5">
          <Label htmlFor="search-date">Date</Label>
          <Select value={value.date} onValueChange={(date) => onChange({ ...value, date })}>
            <SelectTrigger id="search-date" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {days.map((day) => (
                <SelectItem key={day.value} value={day.value}>
                  {day.weekday === 'Today' ? 'Today' : formatDate(day.value)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="search-start">Start time</Label>
          <Select
            value={value.startHour === null ? NO_TIME : String(value.startHour)}
            onValueChange={(hour) => onChange({ ...value, startHour: hour === NO_TIME ? null : Number(hour) })}
          >
            <SelectTrigger id="search-start" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_TIME}>Any time</SelectItem>
              {startHours.map((hour) => (
                <SelectItem key={hour} value={String(hour)}>
                  {formatHour(hour)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="search-hours">Hours</Label>
          <Select value={String(value.hours)} onValueChange={(hours) => onChange({ ...value, hours: Number(hours) })}>
            <SelectTrigger id="search-hours" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {HOUR_CHOICES.map((hours) => (
                <SelectItem key={hours} value={String(hours)}>
                  {hours} {hours === 1 ? 'hour' : 'hours'}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {value.startHour !== null && (
          <Button type="button" variant="ghost" className="press" onClick={onClear}>
            <X />
            Clear
          </Button>
        )}
      </div>
    </section>
  )
}
