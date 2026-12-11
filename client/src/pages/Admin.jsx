import { CalendarDays, ChartColumn, MapPin } from 'lucide-react'
import PageWrapper from '@/components/PageWrapper'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

// The Admin dashboard. Each section is filled in by its own issue:
// Bookings and Blocks (#12, #13, #15), Turfs (#14), Totals (#16).
const sections = [
  { value: 'bookings', label: 'Bookings', icon: CalendarDays, text: 'Every Booking for a day, across all Turfs.' },
  { value: 'turfs', label: 'Turfs', icon: MapPin, text: 'Add, edit and deactivate Turfs.' },
  { value: 'totals', label: 'Totals', icon: ChartColumn, text: 'Bookings, Expected revenue and Occupancy per Turf.' },
]

export default function Admin() {
  useDocumentTitle('Admin')

  return (
    <PageWrapper title="Admin" subtitle="Run TurfTime: Bookings, Turfs and totals.">
      <Tabs defaultValue="bookings" className="gap-6">
        <TabsList className="w-full sm:w-96">
          {sections.map((section) => (
            <TabsTrigger key={section.value} value={section.value}>
              {section.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {sections.map(({ value, icon: Icon, text }) => (
          <TabsContent key={value} value={value}>
            <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-14 text-center">
              <Icon className="size-10 text-muted-foreground" aria-hidden="true" />
              <p className="max-w-xs text-muted-foreground">{text}</p>
              <p className="text-sm font-semibold">Coming soon</p>
            </div>
          </TabsContent>
        ))}
      </Tabs>
    </PageWrapper>
  )
}
