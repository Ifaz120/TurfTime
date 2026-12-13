import BookingsSection from '@/components/admin/BookingsSection'
import ReviewsSection from '@/components/admin/ReviewsSection'
import TotalsSection from '@/components/admin/TotalsSection'
import TurfsSection from '@/components/admin/TurfsSection'
import { isAdmin } from '@turftime/shared'
import LoadingScreen from '@/components/LoadingScreen'
import PageWrapper from '@/components/PageWrapper'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { useMe } from '@/lib/useMe'

// The dashboard for Admins (every Turf) and Turf owners (their own Turfs only; the server limits
// what they get). The Bookings tab holds the day's Blocks too.
export default function Admin() {
  const { me, loading } = useMe()
  const admin = isAdmin(me)
  useDocumentTitle(admin ? 'Admin' : 'Dashboard')
  // Wait for the role, so an Admin never sees the owner's labels or hidden buttons flash by
  if (loading) return <LoadingScreen />

  const sections = [
    { value: 'bookings', label: 'Bookings', content: <BookingsSection /> },
    { value: 'turfs', label: 'Turfs', content: <TurfsSection isAdmin={admin} /> },
    { value: 'reviews', label: 'Reviews', content: <ReviewsSection canModerate={admin} /> },
    { value: 'totals', label: 'Totals', content: <TotalsSection /> },
  ]

  return (
    <PageWrapper
      title={admin ? 'Admin' : 'Dashboard'}
      subtitle={
        admin
          ? 'Run TurfTime: Bookings, Turfs, Reviews and totals.'
          : 'Run your Turfs: Bookings, Blocks, details, Reviews and totals.'
      }
    >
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
