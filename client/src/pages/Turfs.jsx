import { useState } from 'react'
import PageWrapper from '@/components/PageWrapper'
import TurfList from '@/components/TurfList'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { useTurfs } from '@/lib/useApi'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

const filters = ['All', 'Football', 'Cricket']

export default function Turfs() {
  useDocumentTitle('Turfs')
  const [filter, setFilter] = useState('All')
  const { turfs, loading, error, retry } = useTurfs()

  const visibleTurfs = (turfs ?? []).filter((turf) => filter === 'All' || turf.sports.includes(filter))

  return (
    <PageWrapper title="Turfs in Chattogram" subtitle="Pick a ground, then choose your time.">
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
            loading={loading}
            error={error}
            onRetry={retry}
            empty={filter === 'All' ? 'No turfs yet.' : `No ${filter.toLowerCase()} turfs yet.`}
          />
        </TabsContent>
      </Tabs>
    </PageWrapper>
  )
}
