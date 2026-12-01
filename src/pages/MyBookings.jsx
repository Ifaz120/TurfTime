import { collection, doc, onSnapshot, query, updateDoc, where } from 'firebase/firestore'
import { CalendarX, Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import BookingCard from '@/components/BookingCard'
import PageWrapper from '@/components/PageWrapper'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useAuth } from '@/context/AuthContext'
import { db } from '@/firebase/config'
import { formatDate, formatTimeRange, hasBookingEnded } from '@/lib/bookingUtils'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { useNow } from '@/lib/useNow'

function byDateAndTime(a, b) {
  return a.date.localeCompare(b.date) || a.startHour - b.startHour
}

export default function MyBookings() {
  useDocumentTitle('My Bookings')
  const { user } = useAuth()
  const now = useNow()

  const [bookings, setBookings] = useState(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [bookingToCancel, setBookingToCancel] = useState(null)
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    const myBookings = query(collection(db, 'bookings'), where('userId', '==', user.uid))
    const unsubscribe = onSnapshot(
      myBookings,
      (snapshot) => {
        setBookings(snapshot.docs.map((item) => ({ id: item.id, ...item.data() })))
        setLoadFailed(false)
      },
      (error) => {
        console.error('Could not load bookings:', error)
        setLoadFailed(true)
        toast.error('Could not load your bookings.')
      },
    )
    return unsubscribe
  }, [user.uid])

  async function handleCancel() {
    setCancelling(true)
    try {
      // Cancelled bookings are kept; changing the status frees the slot
      await updateDoc(doc(db, 'bookings', bookingToCancel.id), { status: 'cancelled' })
      toast.success('Booking cancelled')
      setBookingToCancel(null)
    } catch (error) {
      console.error('Cancel failed:', error)
      toast.error('Could not cancel the booking. Please try again.')
    } finally {
      setCancelling(false)
    }
  }

  const sorted = [...(bookings ?? [])].sort(byDateAndTime)
  const confirmed = sorted.filter((booking) => booking.status === 'confirmed')

  const tabs = [
    {
      value: 'upcoming',
      label: 'Upcoming',
      items: confirmed.filter((booking) => !hasBookingEnded(booking, now)),
      empty: 'No upcoming bookings. Find a turf and pick your next match time.',
      canCancel: true,
    },
    {
      value: 'past',
      label: 'Past',
      items: confirmed.filter((booking) => hasBookingEnded(booking, now)).reverse(),
      empty: 'Matches you have played will appear here.',
    },
    {
      value: 'cancelled',
      label: 'Cancelled',
      items: sorted.filter((booking) => booking.status === 'cancelled').reverse(),
      empty: 'You have not cancelled any bookings.',
    },
  ]

  function renderContent() {
    if (loadFailed) {
      return (
        <Alert variant="destructive">
          <AlertTitle>Bookings could not be loaded</AlertTitle>
          <AlertDescription>Check your connection and reload the page.</AlertDescription>
        </Alert>
      )
    }

    if (bookings === null) {
      return (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" role="status" aria-label="Loading">
          {[1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-56 rounded-3xl" />
          ))}
        </div>
      )
    }

    return (
      <Tabs defaultValue="upcoming" className="gap-6">
        <TabsList className="w-full sm:w-96">
          {tabs.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label} ({tab.items.length})
            </TabsTrigger>
          ))}
        </TabsList>

        {tabs.map((tab) => (
          <TabsContent key={tab.value} value={tab.value}>
            {tab.items.length === 0 ? (
              <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-dashed px-6 py-14 text-center">
                <CalendarX className="size-10 text-muted-foreground" aria-hidden="true" />
                <p className="max-w-xs text-muted-foreground">{tab.empty}</p>
                {tab.value === 'upcoming' && (
                  <Button asChild size="lg" className="press">
                    <Link to="/turfs">Book a Turf</Link>
                  </Button>
                )}
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {tab.items.map((booking) => (
                  <BookingCard
                    key={booking.id}
                    booking={booking}
                    onCancel={tab.canCancel ? setBookingToCancel : undefined}
                  />
                ))}
              </div>
            )}
          </TabsContent>
        ))}
      </Tabs>
    )
  }

  return (
    <PageWrapper title="My Bookings" subtitle="Your upcoming, past and cancelled slots.">
      {renderContent()}

      <Dialog
        open={bookingToCancel !== null}
        onOpenChange={(open) => !open && setBookingToCancel(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Cancel this booking?</DialogTitle>
            <DialogDescription>
              {bookingToCancel &&
                `${bookingToCancel.turfName}, ${formatDate(bookingToCancel.date)}, ${formatTimeRange(bookingToCancel.startHour, bookingToCancel.hours)}. The slot will open for other players.`}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" className="press" onClick={() => setBookingToCancel(null)}>
              Keep booking
            </Button>
            <Button variant="destructive" className="press" onClick={handleCancel} disabled={cancelling}>
              {cancelling && <Loader2 className="animate-spin" />}
              Cancel booking
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageWrapper>
  )
}
