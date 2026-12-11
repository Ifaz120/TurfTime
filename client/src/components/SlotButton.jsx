// One hourly slot. Props: hour, status ('open' | 'booked' | 'unavailable' | 'past'), selected, onClick
import { Zap } from 'lucide-react'
import { formatHour, isPeakHour } from '@turftime/shared'
import { cn } from '@/lib/utils'

const statusStyles = {
  open: 'border-emerald-600/30 bg-emerald-50 text-emerald-900 hover:border-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-200',
  booked:
    'border-red-600/20 bg-red-100 text-red-800 dark:bg-red-500/15 dark:text-red-300',
  // Blocked by an Admin: grey like Past, but not faded, since the hour is still to come
  unavailable: 'border-transparent bg-zinc-200 text-zinc-600 dark:bg-zinc-700/60 dark:text-zinc-300',
  past: 'border-transparent bg-muted text-muted-foreground opacity-60',
}

const statusLabels = { open: 'Open', booked: 'Booked', unavailable: 'Unavailable', past: 'Past' }

export default function SlotButton({ hour, status, selected, onClick }) {
  const isOpen = status === 'open'

  return (
    <button
      type="button"
      onClick={() => onClick(hour)}
      disabled={!isOpen}
      aria-pressed={selected}
      className={cn(
        'press flex min-h-16 flex-col items-center justify-center rounded-2xl border-2 px-1 py-2',
        statusStyles[status],
        selected && isOpen && 'border-primary bg-primary text-primary-foreground hover:border-primary dark:bg-primary dark:text-primary-foreground',
        selected && !isOpen && 'border-dashed border-destructive opacity-100',
      )}
    >
      <span className="text-sm font-bold tabular-nums">{formatHour(hour)}</span>
      <span className="flex items-center gap-0.5 text-xs">
        {selected && isOpen ? 'Selected' : statusLabels[status]}
        {isPeakHour(hour) && (
          <>
            <Zap className="size-3 fill-current" aria-hidden="true" />
            <span className="sr-only">, peak hour</span>
          </>
        )}
      </span>
    </button>
  )
}
