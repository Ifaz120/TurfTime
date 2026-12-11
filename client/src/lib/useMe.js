import { useEffect, useState } from 'react'
import { useAuth } from '@/context/AuthContext'
import { apiFetch } from '@/lib/api'

// The signed-in user as the API sees them, including their role.
// Use the role only to show or hide UI: the server checks it on every Admin request.
// Returns { me, loading }; me is null when signed out or if the request failed.
export function useMe() {
  const { user, getIdToken } = useAuth()
  const uid = user?.uid ?? null
  const [result, setResult] = useState({ uid: null, me: null })

  useEffect(() => {
    if (!uid) return undefined
    let ignore = false
    getIdToken()
      .then((token) => apiFetch('/api/me', { token }))
      .then(
        (data) => !ignore && setResult({ uid, me: data.user }),
        () => !ignore && setResult({ uid, me: null }),
      )
    return () => {
      ignore = true
    }
  }, [uid, getIdToken])

  const current = uid !== null && result.uid === uid
  return { me: current ? result.me : null, loading: uid !== null && !current }
}
