import { Link } from 'react-router-dom'
import TurfList from '@/components/TurfList'
import { Button } from '@/components/ui/button'
import { useTurfs } from '@/lib/useApi'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

const steps = [
  { title: 'Choose a turf', text: 'Compare grounds, sports and hourly rates.' },
  { title: 'Pick a time', text: 'See open slots live and select one to three hours.' },
  { title: 'Confirm and play', text: 'Add your team details, then pay at the turf.' },
]

function PitchLines() {
  return (
    <svg
      viewBox="0 0 600 400"
      preserveAspectRatio="xMidYMid slice"
      className="pointer-events-none absolute inset-0 size-full text-white/15"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      aria-hidden="true"
    >
      <path d="M430 -10v420" />
      <circle cx="430" cy="200" r="105" />
      <circle cx="430" cy="200" r="4" fill="currentColor" />
      <path d="M610 90H540v220h70" />
    </svg>
  )
}

export default function Home() {
  useDocumentTitle('Book football and cricket turfs')
  const { turfs, loading, error, retry } = useTurfs()

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <section className="relative overflow-hidden rounded-4xl bg-pitch bg-[repeating-linear-gradient(90deg,transparent_0_72px,rgb(255_255_255/0.035)_72px_144px)] px-6 py-16 text-white sm:px-12 sm:py-24">
        <PitchLines />
        <div className="relative max-w-xl">
          <h1 className="display">Your match starts with a free slot.</h1>
          <p className="mt-5 max-w-md text-lg text-emerald-50/85">
            Book football and cricket turfs in Chattogram by the hour, from 6 AM until midnight.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild size="lg" className="press bg-flood text-neutral-900 hover:bg-flood/90">
              <Link to="/turfs">Book a Turf</Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="ghost"
              className="press text-white ring-1 ring-white/40 hover:bg-white/10 hover:text-white dark:hover:bg-white/10"
            >
              <Link to="/rules">Read the rules</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className="mt-14">
        <h2 className="page-title">How it works</h2>
        <ol className="mt-6 grid gap-6 sm:grid-cols-3">
          {steps.map((step, index) => (
            <li key={step.title} className="flex gap-4">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-primary font-bold text-primary-foreground">
                {index + 1}
              </span>
              <div>
                <h3 className="section-title">{step.title}</h3>
                <p className="mt-1 text-muted-foreground">{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="page-title">Featured turfs</h2>
          <Link to="/turfs" className="font-semibold text-primary hover:underline">
            See all turfs
          </Link>
        </div>
        <div className="mt-6">
          <TurfList turfs={turfs} loading={loading} error={error} onRetry={retry} />
        </div>
      </section>
    </div>
  )
}
