import { Loader2 } from 'lucide-react'

export default function LoadingScreen() {
  return (
    <div role="status" className="flex min-h-[50vh] items-center justify-center">
      <Loader2 className="size-8 animate-spin text-primary" aria-hidden="true" />
      <span className="sr-only">Loading</span>
    </div>
  )
}
