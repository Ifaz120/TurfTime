import { useEffect, useState } from 'react'
import { apiFetch, apiUrl } from '@/lib/api'

// The booked and Unavailable (Blocked) hours for a Turf and date, kept live: the server
// sends an event over Server-Sent Events whenever they change, and the hours are fetched again.
// Returns { bookedHours, unavailableHours, error, loading }.
const NO_HOURS = { bookedHours: [], unavailableHours: [] }

export function useAvailability(turfId, date) {
  const key = `${turfId}|${date}`
  const [result, setResult] = useState({ key: null, hours: NO_HOURS, error: null })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    let ignore = false
    const query = `/api/turfs/${encodeURIComponent(turfId)}/availability?date=${date}`
    apiFetch(query).then(
      (data) => !ignore && setResult({ key, hours: data, error: null }),
      (error) => !ignore && setResult({ key, hours: NO_HOURS, error }),
    )
    return () => {
      ignore = true
    }
  }, [key, turfId, date, version])

  useEffect(() => {
    const refresh = () => setVersion((count) => count + 1)
    const source = new EventSource(
      apiUrl(`/api/turfs/${encodeURIComponent(turfId)}/availability/stream?date=${date}`),
    )
    source.addEventListener('availability', refresh)

    // The browser reconnects on its own after a drop; refetch then, in case we missed an event
    let connectedBefore = false
    source.onopen = () => {
      if (connectedBefore) refresh()
      connectedBefore = true
    }
    return () => source.close()
  }, [turfId, date])

  const current = result.key === key
  return {
    bookedHours: current ? result.hours.bookedHours : [],
    unavailableHours: current ? result.hours.unavailableHours : [],
    error: current ? result.error : null,
    loading: !current,
  }
}
