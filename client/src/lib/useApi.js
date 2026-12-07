import { useCallback, useEffect, useState } from 'react'
import { apiFetch } from '@/lib/api'

// Loads a GET endpoint. Returns { data, error, loading, retry }.
export function useApi(path) {
  const [result, setResult] = useState({ path: null, data: null, error: null })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let ignore = false
    apiFetch(path).then(
      (data) => !ignore && setResult({ path, data, error: null }),
      (error) => !ignore && setResult({ path, data: null, error }),
    )
    return () => {
      ignore = true
    }
  }, [path, attempt])

  const retry = useCallback(() => {
    setResult({ path: null, data: null, error: null })
    setAttempt((count) => count + 1)
  }, [])

  const current = result.path === path
  return {
    data: current ? result.data : null,
    error: current ? result.error : null,
    loading: !current,
    retry,
  }
}

export function useTurfs() {
  const { data, ...rest } = useApi('/api/turfs')
  return { turfs: data?.turfs ?? null, ...rest }
}

export function useTurf(turfId) {
  const { data, ...rest } = useApi(`/api/turfs/${encodeURIComponent(turfId)}`)
  return { turf: data?.turf ?? null, ...rest }
}
