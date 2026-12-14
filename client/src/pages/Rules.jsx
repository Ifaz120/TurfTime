import { CircleCheck } from 'lucide-react'
import { CANCELLATION_CUTOFF_HOURS } from '@turftime/shared'
import PageWrapper from '@/components/PageWrapper'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

const rules = [
  'Arrive 10 minutes early. Your slot starts and ends on time.',
  'Wear proper turf shoes or rubber studs. No metal studs.',
  'No smoking, vaping or alcohol anywhere on the premises.',
  'No food, chewing gum or glass bottles on the playing surface.',
  'Take care of the nets, goals and equipment. Damage must be paid for.',
  'Respect staff, other teams and neighbours.',
]

const cancellationPolicy = [
  `Cancel from My Bookings up to ${CANCELLATION_CUTOFF_HOURS} hours before your booking starts. Each booking shows until when.`,
  `Inside those ${CANCELLATION_CUTOFF_HOURS} hours, or once a booking has started, it can't be cancelled.`,
  'A cancelled slot opens for other players straight away.',
  'Pay at the turf bookings have nothing to refund. If you paid online and cancel, a full refund is due to you; we pay it back by hand, so allow a few days.',
  'Pay now holds your hours for 10 minutes while you pay. If the payment fails, is cancelled or runs out of time, the hours open again.',
  'All times are Chattogram time.',
]

const faqs = [
  {
    question: 'What are the opening hours?',
    answer: 'Slots run every hour from 6:00 AM until midnight.',
  },
  {
    question: 'Why is the evening more expensive?',
    answer: 'Hours from 6 PM to midnight are peak hours: demand is high and floodlights are on.',
  },
  {
    question: 'How long can I book?',
    answer: 'One, two or three hours in a row, as long as every hour is Open.',
  },
  {
    question: 'Who can see my name and phone number?',
    answer:
      'The name, phone and team on your booking are visible to TurfTime and to the owner of the turf you booked, so they can reach you about your slot. They are never shown to other players.',
  },
  {
    question: 'How do I pay?',
    answer: 'Pay in cash or by mobile banking at the turf before your session.',
  },
  {
    question: 'How many players can come?',
    answer: 'Football: 5 to 22 players. Cricket: 6 to 22 players.',
  },
  {
    question: 'What if it rains?',
    answer: 'Talk to the turf staff on the day. If the ground is unplayable they can arrange another time.',
  },
]

function RuleList({ title, items }) {
  return (
    <section className="rounded-3xl bg-card p-6 shadow-sm ring-1 ring-foreground/5">
      <h2 className="section-title">{title}</h2>
      <ul className="mt-4 space-y-3">
        {items.map((item) => (
          <li key={item} className="flex gap-3">
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Rules() {
  useDocumentTitle('Rules & FAQ')

  return (
    <PageWrapper title="Rules & FAQ" subtitle="Read this before your first match.">
      <div className="grid gap-6 md:grid-cols-2">
        <RuleList title="Turf rules" items={rules} />
        <RuleList title="Cancellation policy" items={cancellationPolicy} />
      </div>

      <section className="mt-6 rounded-3xl bg-card p-6 shadow-sm ring-1 ring-foreground/5">
        <h2 className="section-title">Frequently asked questions</h2>
        <Accordion type="single" collapsible className="mt-2">
          {faqs.map((faq) => (
            <AccordionItem key={faq.question} value={faq.question}>
              <AccordionTrigger className="py-4 text-base">{faq.question}</AccordionTrigger>
              <AccordionContent className="text-base text-muted-foreground">
                {faq.answer}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
      </section>
    </PageWrapper>
  )
}
