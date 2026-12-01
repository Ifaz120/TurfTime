import FormField from '@/components/FormField'
import { Input } from '@/components/ui/input'
import { PLAYER_LIMITS } from '@/lib/validation'

export default function BookingForm({ sport, values, errors, onChange }) {
  const { min, max } = PLAYER_LIMITS[sport]

  function inputProps(field) {
    return {
      id: field,
      name: field,
      value: values[field],
      onChange: (event) => onChange(field, event.target.value),
      'aria-invalid': Boolean(errors[field]),
      'aria-describedby': errors[field] ? `${field}-error` : undefined,
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <FormField label="Full name" id="name" error={errors.name}>
        <Input {...inputProps('name')} autoComplete="name" />
      </FormField>
      <FormField label="Phone number" id="phone" error={errors.phone}>
        <Input {...inputProps('phone')} type="tel" autoComplete="tel" placeholder="01712345678" />
      </FormField>
      <FormField label="Team name" id="teamName" error={errors.teamName}>
        <Input {...inputProps('teamName')} placeholder="Port City Strikers" />
      </FormField>
      <FormField label={`Number of players (${min} to ${max})`} id="players" error={errors.players}>
        <Input {...inputProps('players')} type="number" inputMode="numeric" min={min} max={max} />
      </FormField>
    </div>
  )
}
