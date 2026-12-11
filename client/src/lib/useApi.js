import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'
import { useSignInAgain } from '@/lib/useSignInAgain'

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

// Loads a GET endpoint that needs the signed-in user's token, and loads it again
// when the window regains focus or refresh() is called. The last data stays on screen
// while a reload is on its way; a new path starts empty. A 401 sends the person to
// sign in again. Returns { data, error, refresh }: both null while the first load runs.
export function useAuthedApi(path) {
  const { getIdToken } = useAuth()
  const signInAgain = useSignInAgain()
  const [result, setResult] = useState({ path: null, data: null, error: null })
  const [refreshCount, setRefreshCount] = useState(0)

  const refresh = useCallback(() => setRefreshCount((count) => count + 1), [])

  useEffect(() => {
    window.addEventListener('focus', refresh)
    return () => window.removeEventListener('focus', refresh)
  }, [refresh])

  useEffect(() => {
    let ignore = false
    getIdToken()
      .then((token) => apiFetch(path, { token }))
      .then(
        (data) => !ignore && setResult({ path, data, error: null }),
        (error) => {
          if (ignore) return
          if (error.status === 401) {
            toast.error(error.message)
            signInAgain()
            return
          }
          console.error(`Could not load ${path}:`, error)
          setResult((previous) => ({ path, data: previous.path === path ? previous.data : null, error }))
        },
      )
    return () => {
      ignore = true
    }
  }, [path, getIdToken, signInAgain, refreshCount])

  const current = result.path === path
  return { data: current ? result.data : null, error: current ? result.error : null, refresh }
}

export function useTurfs() {
  const { data, ...rest } = useApi('/api/turfs')
  return { turfs: data?.turfs ?? null, ...rest }
}

export function useTurf(turfId) {
  const { data, ...rest } = useApi(`/api/turfs/${encodeURIComponent(turfId)}`)
  return { turf: data?.turf ?? null, ...rest }
}
