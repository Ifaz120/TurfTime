// Label, input and error message. Props: label, id, error, children
import ErrorMessage from '@/components/ErrorMessage'
import { Label } from '@/components/ui/label'

export default function FormField({ label, id, error, children }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      {children}
      <ErrorMessage id={`${id}-error`}>{error}</ErrorMessage>
    </div>
  )
}
