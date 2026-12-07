// Red error text, hidden when empty. Props: children, id
import { CircleAlert } from 'lucide-react'

export default function ErrorMessage({ children, id }) {
  if (!children) return null

  return (
    <p id={id} role="alert" className="flex items-start gap-1.5 text-sm font-medium text-destructive">
      <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  )
}
