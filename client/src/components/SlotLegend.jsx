import { Zap } from 'lucide-react'

const items = [
  { label: 'Open', color: 'bg-emerald-200 ring-emerald-600/60 dark:bg-emerald-500/30' },
  { label: 'Selected', color: 'bg-primary ring-primary' },
  { label: 'Booked', color: 'bg-red-300 ring-red-600/50 dark:bg-red-500/50' },
  { label: 'Unavailable', color: 'bg-zinc-300 ring-zinc-500/50 dark:bg-zinc-600' },
  { label: 'Past', color: 'bg-muted ring-input' },
]

export default function SlotLegend() {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-1.5">
          <span className={`size-3.5 rounded-sm ring-1 ${item.color}`} aria-hidden="true" />
          {item.label}
        </li>
      ))}
      <li className="flex items-center gap-1.5">
        <Zap className="size-3.5 fill-current" aria-hidden="true" />
        Peak price (6 PM onwards)
      </li>
    </ul>
  )
}
