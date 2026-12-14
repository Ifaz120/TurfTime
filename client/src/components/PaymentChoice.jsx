// Pay now or Pay at the Turf. Props: value ('venue' | 'online'), onChange(value), total
import { CreditCard, Store } from 'lucide-react'
import { PAYMENT_HOLD_MINUTES, PAYMENT_METHODS } from '@turftime/shared'
import { cn } from '@/lib/utils'

const OPTIONS = [
  {
    value: PAYMENT_METHODS.venue,
    icon: Store,
    title: 'Pay at the Turf',
    text: 'Book now and pay when you arrive.',
  },
  {
    value: PAYMENT_METHODS.online,
    icon: CreditCard,
    title: 'Pay now',
    text: `Pay the full amount online (bKash, Nagad, cards). We hold your hours for ${PAYMENT_HOLD_MINUTES} minutes while you pay.`,
  },
]

export default function PaymentChoice({ value, onChange }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">Payment</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {OPTIONS.map(({ value: option, icon: Icon, title, text }) => (
          <label
            key={option}
            className={cn(
              'press flex cursor-pointer gap-3 rounded-2xl border-2 border-transparent bg-muted p-3',
              value === option && 'border-primary bg-card',
            )}
          >
            <input
              type="radio"
              name="payment"
              value={option}
              checked={value === option}
              onChange={() => onChange(option)}
              className="mt-1 size-4 accent-primary"
            />
            <span>
              <span className="flex items-center gap-1.5 font-semibold">
                <Icon className="size-4" aria-hidden="true" />
                {title}
              </span>
              <span className="mt-0.5 block text-xs text-muted-foreground">{text}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
