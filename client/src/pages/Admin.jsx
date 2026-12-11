import { ChartColumn } from 'lucide-react'
import BookingsSection from '@/components/admin/BookingsSection'
import TurfsSection from '@/components/admin/TurfsSection'
import PageWrapper from '@/components/PageWrapper'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

// The Admin dashboard. Blocks (#15) will join the Bookings tab; Totals (#16) is still to come.
const sections = [
  { value: 'bookings', label: 'Bookings', content: <BookingsSection /> },
  { value: 'turfs', label: 'Turfs', content: <TurfsSection /> },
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
        {sections.map(({ value, content, icon: Icon, text }) => (
          <TabsContent key={value} value={value}>
            {content ?? (
              <div className="flex flex-col items-center gap-3 rounded-3xl border-2 border-dashed px-6 py-14 text-center">
                <Icon className="size-10 text-muted-foreground" aria-hidden="true" />
                <p className="max-w-xs text-muted-foreground">{text}</p>
                <p className="text-sm font-semibold">Coming soon</p>
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    </PageWrapper>
  )
}
