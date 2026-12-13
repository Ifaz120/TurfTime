import { getChattogramToday, getSearchStartHours } from '@turftime/shared'
import { useState } from 'react'
import PageWrapper from '@/components/PageWrapper'
import SearchBar from '@/components/SearchBar'
import TurfList from '@/components/TurfList'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTurfs } from '@/lib/useApi'
import { useDocumentTitle } from '@/lib/useDocumentTitle'
import { useNow } from '@/lib/useNow'
import { useSearch } from '@/lib/useSearch'

const filters = ['All', 'Football', 'Cricket']

export default function Turfs() {
  useDocumentTitle('Turfs')
  const now = useNow()
  const [filter, setFilter] = useState('All')
  const [when, setWhen] = useState({ date: null, startHour: null, hours: 1 })
  const { turfs, loading, error, retry } = useTurfs()

  // After Chattogram midnight a picked date can leave the window; a time that no longer
  // fits the date or length is dropped. With no time chosen the page works as before.
  const today = getChattogramToday(now)
  const date = when.date && when.date >= today ? when.date : today
  const startHour = getSearchStartHours({ date, hours: when.hours, now }).includes(when.startHour) ? when.startHour : null
  const searching = startHour !== null

  const search = useSearch(searching ? { date, startHour, hours: when.hours, sport: filter === 'All' ? '' : filter } : null)

  const sportTurfs = (turfs ?? []).filter((turf) => filter === 'All' || turf.sports.includes(filter))
  const matches = searching
    ? Object.fromEntries(
        (search.results ?? []).map(({ turf, ...result }) => [turf.id, { ...result, date, startHour, hours: when.hours }]),
      )
    : undefined
  // Open Turfs first, as the server ordered them
  const visibleTurfs = searching ? (search.results ?? []).map(({ turf }) => turf) : sportTurfs

  return (
    <PageWrapper title="Turfs in Chattogram" subtitle="Pick a ground, then choose your time.">
      <SearchBar
        value={{ date, startHour, hours: when.hours }}
        now={now}
        onChange={setWhen}
        onClear={() => setWhen({ date, startHour: null, hours: when.hours })}
      />
      <Tabs value={filter} onValueChange={setFilter} className="gap-6">
        <TabsList aria-label="Filter by sport" className="w-full sm:w-80">
          {filters.map((name) => (
            <TabsTrigger key={name} value={name}>
              {name}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value={filter}>
          <TurfList
            turfs={visibleTurfs}
            matches={matches}
            loading={searching ? search.loading : loading}
            error={searching ? search.error : error}
            onRetry={searching ? search.retry : retry}
            empty={filter === 'All' ? 'No turfs yet.' : `No ${filter.toLowerCase()} turfs yet.`}
          />
        </TabsContent>
      </Tabs>
    </PageWrapper>
  )
}
