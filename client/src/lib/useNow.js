// The current instant, refreshed every 30 seconds. Read it only through the
// Chattogram-time helpers in @turftime/shared, never with getHours() and friends.
import { useEffect, useState } from 'react'

export function useNow() {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])

  return now
}
