import { useState } from 'react'
import PageWrapper from '@/components/PageWrapper'
import TurfCard from '@/components/TurfCard'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { turfs } from '@/data/turfs'
import { useDocumentTitle } from '@/lib/useDocumentTitle'

const filters = ['All', 'Football', 'Cricket']

export default function Turfs() {
  useDocumentTitle('Turfs')
  const [filter, setFilter] = useState('All')

  const visibleTurfs = turfs.filter((turf) => filter === 'All' || turf.sports.includes(filter))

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
        <TabsContent value={filter} className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {visibleTurfs.map((turf) => (
            <TurfCard key={turf.id} turf={turf} />
          ))}
        </TabsContent>
      </Tabs>
    </PageWrapper>
  )
}
