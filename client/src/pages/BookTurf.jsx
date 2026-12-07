import { collection, onSnapshot, query, where } from 'firebase/firestore'
import {
  calculatePrice,
  getNext7Days,
  getRangeProblem,
  isPastSlot,
  SLOT_HOURS,
  validateBookingDetails,
} from '@turftime/shared'
import { Loader2, MapPin } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { toast } from 'sonner'
import BookingForm from '@/components/BookingForm'
import ConfirmationDialog from '@/components/ConfirmationDialog'
import ErrorMessage from '@/components/ErrorMessage'
import LoadingScreen from '@/components/LoadingScreen'
import PageWrapper from '@/components/PageWrapper'
import PriceSummary from '@/components/PriceSummary'
import SlotButton from '@/components/SlotButton'
import SlotLegend from '@/components/SlotLegend'
import TurfImage from '@/components/TurfImage'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/context/AuthContext'
import { db } from '@/firebase/config'
import { createBooking, SlotTakenError } from '@/lib/bookingService'
import { useTurf } from '@/lib/useApi'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { useNow } from '@/lib/useNow'
import { cn } from '@/lib/utils'

// One document per booked hour, so this never exposes anyone's personal details
function bookedSlotsQuery(turfId, date) {
  return query(collection(db, 'slots'), where('turfId', '==', turfId), where('date', '==', date))
}

export default function BookTurf() {
  const { turfId } = useParams()
  const { turf, loading, error, retry } = useTurf(turfId)

  if (loading) return <LoadingScreen />

  if (error && error.status !== 404) {
    return (
      <PageWrapper title="Turf could not be loaded" subtitle={error.message}>
        <Button size="lg" className="press" onClick={retry}>
          Try again
        </Button>
      </PageWrapper>
    )
  }

  if (!turf) {
    return (
      <PageWrapper title="Turf not found" subtitle="There is no turf at this address.">
        <Button asChild size="lg" className="press">
          <Link to="/turfs">See all turfs</Link>
        </Button>
      </PageWrapper>
    )
  }

  return <BookingScreen key={turf.id} turf={turf} />
}

function BookingScreen({ turf }) {
  useDocumentTitle(`Book ${turf.name}`)
  const { user } = useAuth()
  const now = useNow()
  const days = getNext7Days(now)

  const [sport, setSport] = useState(turf.sports[0])
  const [pickedDate, setPickedDate] = useState(days[0].value)
  const [startHour, setStartHour] = useState(null)
  const [hours, setHours] = useState(1)
  const [details, setDetails] = useState({ name: null, phone: '', teamName: '', players: '' })
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [confirmedBooking, setConfirmedBooking] = useState(null)
  const [availability, setAvailability] = useState({ date: null, bookedHours: [], failed: false })

  // After Chattogram midnight, a date that has left the 7-day window falls back to today
  const selectedDate = days.some((day) => day.value === pickedDate) ? pickedDate : days[0].value

  const formValues = { ...details, name: details.name ?? user.displayName ?? '' }

  // Live availability: runs again whenever a booking changes
  useEffect(() => {
    const unsubscribe = onSnapshot(
      bookedSlotsQuery(turf.id, selectedDate),
      (snapshot) => {
        const bookedHours = snapshot.docs.map((doc) => doc.data().hour)
        setAvailability({ date: selectedDate, bookedHours, failed: false })
      },
      (error) => {
        console.error('Could not load availability:', error)
        setAvailability({ date: selectedDate, bookedHours: [], failed: true })
        toast.error('Could not load the slots. Check your connection.')
      },
    )
    // Stop the old listener before starting a new one
    return unsubscribe
  }, [turf.id, selectedDate])

  const loading = availability.date !== selectedDate
  const loadFailed = !loading && availability.failed
  const bookedHours = loading ? [] : availability.bookedHours

  const rangeProblem =
    startHour === null || loading || submitting
      ? ''
      : getRangeProblem({ date: selectedDate, startHour, hours, bookedHours, now })

  function getStatus(hour) {
    if (isPastSlot(selectedDate, hour, now)) return 'past'
    return bookedHours.includes(hour) ? 'booked' : 'open'
  }

  function handleDateChange(date) {
    setPickedDate(date)
    setStartHour(null)
  }

  function handleSlotClick(hour) {
    setStartHour(hour)
    setErrors({ ...errors, slot: undefined })
  }

  function handleSportChange(value) {
    setSport(value)
    setErrors({ ...errors, players: undefined })
  }

  function handleDetailChange(field, value) {
    setDetails({ ...details, [field]: value })
    setErrors({ ...errors, [field]: undefined })
  }

  async function handleSubmit(event) {
    event.preventDefault()

    const newErrors = validateBookingDetails(formValues, sport)
    if (startHour === null) newErrors.slot = 'Pick a start time in the grid.'
    setErrors(newErrors)
    if (Object.keys(newErrors).length > 0 || rangeProblem) {
      toast.error('Check the highlighted details and try again.')
      return
    }

    setSubmitting(true)
    try {
      const booking = {
        turfId: turf.id,
        turfName: turf.name,
        sport,
        date: selectedDate,
        startHour,
        hours,
        totalPrice: calculatePrice(turf, startHour, hours).total,
        name: formValues.name.trim(),
        phone: formValues.phone.trim(),
        teamName: formValues.teamName.trim(),
        players: Number(formValues.players),
        userId: user.uid,
        userEmail: user.email,
        status: 'confirmed',
      }
      // The transaction fails if someone else took any of these hours first
      const bookingId = await createBooking(booking)

      setConfirmedBooking({ id: bookingId, ...booking })
      setStartHour(null)
      toast.success('Booking confirmed')
    } catch (error) {
      if (error instanceof SlotTakenError) {
        toast.error('Someone just booked that time. Please pick another slot.')
        setStartHour(null)
      } else {
        console.error('Booking failed:', error)
        toast.error('Your booking was not saved. Please try again.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  function handleBookAnother() {
    setConfirmedBooking(null)
    setHours(1)
    setDetails({ ...details, teamName: '', players: '' })
  }

  const panel = 'rounded-3xl bg-card p-5 shadow-sm ring-1 ring-foreground/5'

  return (
    <PageWrapper title="Book your slot" subtitle="Slots update live as other people book.">
      <section className={cn(panel, 'mb-6 flex flex-col gap-4 sm:flex-row')}>
        <TurfImage src={turf.image} alt={turf.name} className="h-40 w-full rounded-2xl sm:h-32 sm:w-48" />
        <div>
          <h2 className="section-title">{turf.name}</h2>
          <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-4" aria-hidden="true" />
            {turf.location}
          </p>
          <p className="mt-2 text-sm">{turf.description}</p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            {turf.amenities.map((item) => (
              <li key={item}>
                <Badge variant="secondary">{item}</Badge>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <form onSubmit={handleSubmit} noValidate className="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
        <section className={cn(panel, 'space-y-6')}>
          <div className="space-y-1.5">
            <Label htmlFor="sport">Sport</Label>
            <Select value={sport} onValueChange={handleSportChange}>
              <SelectTrigger id="sport" className="w-full sm:w-60">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {turf.sports.map((name) => (
                  <SelectItem key={name} value={name}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Date</legend>
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
              {days.map((day) => (
                <button
                  key={day.value}
                  type="button"
                  onClick={() => handleDateChange(day.value)}
                  aria-pressed={day.value === selectedDate}
                  className={cn(
                    'press flex flex-col items-center rounded-2xl border-2 border-transparent bg-muted py-2',
                    day.value === selectedDate && 'bg-primary text-primary-foreground',
                  )}
                >
                  <span className="text-xs font-medium">{day.weekday}</span>
                  <span className="text-xl font-extrabold tabular-nums">{day.day}</span>
                  <span className="text-xs">{day.month}</span>
                </button>
              ))}
            </div>
          </fieldset>

          <fieldset className="space-y-3">
            <legend className="mb-2 text-sm font-medium">Start time</legend>
            <SlotLegend />

            {loadFailed ? (
              <Alert variant="destructive">
                <AlertTitle>Slots could not be loaded</AlertTitle>
                <AlertDescription>
                  Check your connection and the Firestore setup, then reload the page.
                </AlertDescription>
              </Alert>
            ) : (
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-4 xl:grid-cols-6">
                {SLOT_HOURS.map((hour) =>
                  loading ? (
                    <Skeleton key={hour} className="h-16 rounded-2xl" />
                  ) : (
                    <SlotButton
                      key={hour}
                      hour={hour}
                      status={getStatus(hour)}
                      selected={startHour !== null && hour >= startHour && hour < startHour + hours}
                      onClick={handleSlotClick}
                    />
                  ),
                )}
              </div>
            )}
            <ErrorMessage>{errors.slot}</ErrorMessage>
          </fieldset>

          <fieldset>
            <legend className="mb-2 text-sm font-medium">Duration</legend>
            <div className="grid grid-cols-3 gap-1 rounded-full bg-muted p-1 sm:w-80">
              {[1, 2, 3].map((value) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setHours(value)}
                  aria-pressed={hours === value}
                  className={cn(
                    'press h-10 rounded-full text-sm font-semibold',
                    hours === value && 'bg-card shadow-sm ring-1 ring-foreground/10',
                  )}
                >
                  {value} {value === 1 ? 'hour' : 'hours'}
                </button>
              ))}
            </div>
          </fieldset>
          <ErrorMessage>{rangeProblem}</ErrorMessage>
        </section>

        <div className="lg:sticky lg:top-24 lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <PriceSummary turf={turf} date={selectedDate} startHour={startHour} hours={hours} />
        </div>

        <section className={cn(panel, 'space-y-5')}>
          <h2 className="section-title">Your details</h2>
          <BookingForm sport={sport} values={formValues} errors={errors} onChange={handleDetailChange} />
          <Button
            type="submit"
            size="lg"
            className="press w-full sm:w-auto"
            disabled={submitting || loading || loadFailed || Boolean(rangeProblem)}
          >
            {submitting && <Loader2 className="animate-spin" />}
            {submitting ? 'Confirming…' : 'Confirm Booking'}
          </Button>
        </section>
      </form>

      <ConfirmationDialog booking={confirmedBooking} onClose={handleBookAnother} />
    </PageWrapper>
  )
}
