import BookingsSection from '@/components/admin/BookingsSection'
import ReviewsSection from '@/components/admin/ReviewsSection'
import TotalsSection from '@/components/admin/TotalsSection'
import TurfsSection from '@/components/admin/TurfsSection'
import PageWrapper from '@/components/PageWrapper'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

// The Admin dashboard. The Bookings tab holds the day's Blocks too.
const sections = [
  { value: 'bookings', label: 'Bookings', content: <BookingsSection /> },
  { value: 'turfs', label: 'Turfs', content: <TurfsSection /> },
  { value: 'reviews', label: 'Reviews', content: <ReviewsSection /> },
  { value: 'totals', label: 'Totals', content: <TotalsSection /> },
]

export default function Admin() {
  useDocumentTitle('Admin')

  return (
    <PageWrapper title="Admin" subtitle="Run TurfTime: Bookings, Turfs, Reviews and totals.">
      <Tabs defaultValue="bookings" className="gap-6">
        <TabsList className="w-full sm:w-[28rem]">
          {sections.map((section) => (
            <TabsTrigger key={section.value} value={section.value}>
              {section.label}
            </TabsTrigger>
          ))}
        </TabsList>
        {sections.map(({ value, content }) => (
          <TabsContent key={value} value={value}>
            {content}
          </TabsContent>
        ))}
      </Tabs>
    </PageWrapper>
  )
}
