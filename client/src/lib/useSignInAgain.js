import { useCallback } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '@/context/AuthContext'

// For a 401 from the API: the session has expired, so sign out and send the
// Player to log in, coming back to this page afterwards. Signing out first
// matters: the login page sends signed-in users straight back.
export function useSignInAgain() {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const { pathname } = useLocation()

  // Stable across renders, so effects can depend on it
  return useCallback(async () => {
    await logout()
    navigate('/login', { state: { from: pathname } })
  }, [logout, navigate, pathname])
}
