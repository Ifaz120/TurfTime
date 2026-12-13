import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'

// Which Turfs are Open at a date, start hour and length (public, no sign-in). Pass null for no search.
// Loads again when the inputs change and when the window regains focus: there are no live updates here.
// Returns { results, error, loading, retry }; results is null until the first load.
export function useSearch(search) {
  const query = search
    ? new URLSearchParams({
        date: search.date,
        startHour: String(search.startHour),
        hours: String(search.hours),
        ...(search.sport ? { sport: search.sport } : {}),
      }).toString()
    : null
  const [result, setResult] = useState({ query: null, results: null, error: null })
  const [refreshCount, setRefreshCount] = useState(0)

  const refresh = useCallback(() => setRefreshCount((count) => count + 1), [])

  useEffect(() => {
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [refresh])

  useEffect(() => {
    if (!query) return undefined
    let ignore = false
    apiFetch(`/api/search?${query}`).then(
      (data) => !ignore && setResult({ query, results: data.results, error: null }),
      (error) => !ignore && setResult((previous) => ({ query, results: previous.query === query ? previous.results : null, error })),
    )
    return () => {
      ignore = true
    }
  }, [query, refreshCount])

  const current = query !== null && result.query === query
  return {
    results: current ? result.results : null,
    error: current ? result.error : null,
    retry: refresh,
    loading: query !== null && !(current && (result.results || result.error)),
  }
}
