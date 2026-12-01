import { Button } from '@/components/ui/button'

export default function GoogleButton({ onClick, disabled }) {
  return (
    <Button
      type="button"
      variant="outline"
      size="lg"
      className="press w-full"
      onClick={onClick}
      disabled={disabled}
    >
      <span className="font-extrabold" aria-hidden="true">
        G
      </span>
      Continue with Google
    </Button>
  )
}
