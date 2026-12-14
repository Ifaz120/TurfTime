import {
  getNext7Days,
  getRangeProblem,
  isPastSlot,
  MAX_BOOKING_HOURS,
  MIN_BOOKING_HOURS,
  PAYMENT_METHODS,
  SLOT_HOURS,
  validateBookingDetails,
} from '@turftime/shared'
import { Loader2, LogIn, MapPin } from 'lucide-react'
import { useState } from 'react'
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import BookingForm from '@/components/BookingForm'
import ConfirmationDialog from '@/components/ConfirmationDialog'
import ErrorMessage from '@/components/ErrorMessage'
import LoadingScreen from '@/components/LoadingScreen'
import PageWrapper from '@/components/PageWrapper'
import PaymentChoice from '@/components/PaymentChoice'
import RatingSummary from '@/components/RatingSummary'
import PriceSummary from '@/components/PriceSummary'
import ReviewsSection from '@/components/ReviewsSection'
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
import { apiFetch } from '@/lib/api'
import { useTurf } from '@/lib/useApi'
import { useMe } from '@/lib/useMe'
import { useAvailability } from '@/lib/useAvailability'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { useNow } from '@/lib/useNow'
import { usePaymentsOn } from '@/lib/usePaymentsOn'
import { useSignInAgain } from '@/lib/useSignInAgain'
import { cn } from '@/lib/utils'

// The date, start time and hours in a booking link, if they are valid. Whether the time
// is still Open is checked once the Slots have loaded; a bad link just opens the page normally.
function readPreselection(searchParams, days) {
  const date = searchParams.get('date')
  const start = /^\d{1,2}$/.test(searchParams.get('start') ?? '') ? Number(searchParams.get('start')) : null
  const hours = /^\d$/.test(searchParams.get('hours') ?? '') ? Number(searchParams.get('hours')) : null
  const valid =
    days.some((day) => day.value === date) && start !== null && hours >= MIN_BOOKING_HOURS && hours <= MAX_BOOKING_HOURS
  return valid ? { date, start, hours } : null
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
  const { user, loading: authLoading, getIdToken } = useAuth()
  const signInAgain = useSignInAgain()
  const location = useLocation()
  const now = useNow()
  const days = getNext7Days(now)
  const [searchParams] = useSearchParams()
  const { me } = useMe()
  const paymentsOn = usePaymentsOn()
  const [paymentMethod, setPaymentMethod] = useState(PAYMENT_METHODS.venue)

  // A link from search or a teammate: used until the person picks something themselves
  const [preselection, setPreselection] = useState(() => readPreselection(searchParams, days))
  const [sport, setSport] = useState(turf.sports[0])
  const [pickedDate, setPickedDate] = useState(preselection?.date ?? days[0].value)
  const [pickedStart, setPickedStart] = useState(null)
  const [hours, setHours] = useState(preselection?.hours ?? 1)
  // null means "not edited": the field shows what the Profile has
  const [details, setDetails] = useState({ name: null, phone: null, teamName: '', players: '' })
  const [savePhone, setSavePhone] = useState(false)
  const [savedPhone, setSavedPhone] = useState(null)
  const [errors, setErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)
  const [confirmedBooking, setConfirmedBooking] = useState(null)

  // After Chattogram midnight, a date that has left the 7-day window falls back to today
  const selectedDate = days.some((day) => day.value === pickedDate) ? pickedDate : days[0].value

  const profilePhone = savedPhone ?? me?.phone ?? ''
  const formValues = {
    ...details,
    name: details.name ?? (me?.name || user?.displayName || ''),
    phone: details.phone ?? profilePhone,
  }

  // Live: refetched whenever someone books on this Turf and date
  const availability = useAvailability(turf.id, selectedDate)
  const { loading } = availability
  const loadFailed = Boolean(availability.error)
  const { bookedHours, unavailableHours } = availability

  // The chosen start time, or the linked one while it is still Open for this date and length
  const linkedStartIsOpen =
    preselection !== null &&
    preselection.date === selectedDate &&
    !loading &&
    !loadFailed &&
    getRangeProblem({ date: selectedDate, startHour: preselection.start, hours, bookedHours, unavailableHours, now }) === ''
  const startHour = pickedStart ?? (linkedStartIsOpen ? preselection.start : null)

  function clearStart() {
    setPickedStart(null)
    setPreselection(null)
  }

  const rangeProblem =
    startHour === null || loading || submitting
      ? ''
      : getRangeProblem({ date: selectedDate, startHour, hours, bookedHours, unavailableHours, now })

  function getStatus(hour) {
    if (isPastSlot(selectedDate, hour, now)) return 'past'
    if (bookedHours.includes(hour)) return 'booked'
    return unavailableHours.includes(hour) ? 'unavailable' : 'open'
  }

  function handleDateChange(date) {
    setPickedDate(date)
    clearStart()
  }

  function handleSlotClick(hour) {
    setPickedStart(hour)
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
      // No price is sent: the server works it out from the Turf's rates
      const payOnline = paymentsOn && paymentMethod === PAYMENT_METHODS.online
      const { booking, paymentUrl } = await apiFetch('/api/bookings', {
        method: 'POST',
        token: await getIdToken(),
        body: {
          turfId: turf.id,
          sport,
          date: selectedDate,
          startHour,
          hours,
          name: formValues.name.trim(),
          phone: formValues.phone.trim(),
          teamName: formValues.teamName.trim(),
          players: Number(formValues.players),
          payment: payOnline ? PAYMENT_METHODS.online : PAYMENT_METHODS.venue,
        },
      })

      // Pay now: the hours are held; the gateway's page takes the payment and sends the Player
      // back to /payment/result, which shows whether it worked
      if (paymentUrl) {
        if (savePhone && !profilePhone) await saveNumberToProfile(formValues.phone.trim())
        window.location.assign(paymentUrl)
        return
      }

      setConfirmedBooking(booking)
      clearStart()
      toast.success('Booking confirmed')
      if (savePhone && !profilePhone) await saveNumberToProfile(formValues.phone.trim())
    } catch (error) {
      await handleBookingError(error)
    } finally {
      setSubmitting(false)
    }
  }

  // The Booking is already made; a failure here is only a warning
  async function saveNumberToProfile(phone) {
    try {
      await apiFetch('/api/me', { method: 'PATCH', token: await getIdToken(), body: { phone } })
      setSavedPhone(phone)
      setSavePhone(false)
    } catch (error) {
      console.error('Could not save the number to the profile:', error)
      toast.warning('Your Booking is confirmed, but we could not save the number to your profile.')
    }
  }

  async function handleBookingError(error) {
    if (error.code === 'SLOT_TAKEN') {
      // The server says whether someone booked it or it's Unavailable
      toast.error(error.message)
      clearStart()
    } else if (error.status === 401) {
      toast.error(error.message)
      await signInAgain()
    } else if (error.status === 400) {
      const { slot, date, ...fieldErrors } = error.fields
      setErrors({ ...fieldErrors, slot: slot ?? date })
      toast.error(error.message)
    } else {
      console.error('Booking failed:', error)
      toast.error(error.message)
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
          <div className="mt-1">
            <RatingSummary turf={turf} />
          </div>
          {turf.description && <p className="mt-2 text-sm">{turf.description}</p>}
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
                  {availability.error?.message} Reload the page to try again.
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

        {user ? (
          <section className={cn(panel, 'space-y-5')}>
            <h2 className="section-title">Your details</h2>
            <BookingForm
              sport={sport}
              values={formValues}
              errors={errors}
              onChange={handleDetailChange}
              offerSavePhone={!profilePhone && Boolean(me)}
              savePhone={savePhone}
              onSavePhoneChange={setSavePhone}
            />
            {paymentsOn && <PaymentChoice value={paymentMethod} onChange={setPaymentMethod} />}
            <Button
              type="submit"
              size="lg"
              className="press w-full sm:w-auto"
              disabled={submitting || loading || loadFailed || Boolean(rangeProblem)}
            >
              {submitting && <Loader2 className="animate-spin" />}
              {submitting
                ? paymentsOn && paymentMethod === PAYMENT_METHODS.online
                  ? 'Taking you to payment…'
                  : 'Confirming…'
                : paymentsOn && paymentMethod === PAYMENT_METHODS.online
                  ? 'Continue to payment'
                  : 'Confirm Booking'}
            </Button>
          </section>
        ) : authLoading ? (
          // Firebase is still restoring the session; don't flash the sign-in prompt
          <Skeleton className="h-40 rounded-3xl" />
        ) : (
          <section className={cn(panel, 'space-y-3')}>
            <h2 className="section-title">Sign in to book</h2>
            <p className="text-sm text-muted-foreground">
              Anyone can check the open slots. To book one, log in or create a free account and
              you&apos;ll come straight back to this turf.
            </p>
            <Button asChild size="lg" className="press w-full sm:w-auto">
              <Link to="/login" state={{ from: location.pathname }}>
                <LogIn />
                Sign in to book
              </Link>
            </Button>
          </section>
        )}
      </form>

      <ReviewsSection turf={turf} />

      <ConfirmationDialog booking={confirmedBooking} now={now} onClose={handleBookAnother} />
    </PageWrapper>
  )
}
