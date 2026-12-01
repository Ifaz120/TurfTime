import { Navigate, useLocation } from 'react-router-dom'
import LoadingScreen from '@/components/LoadingScreen'
import { useAuth } from '@/context/AuthContext'

export default function PublicOnlyRoute({ children }) {
  const { user, loading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingScreen />

  if (user) return <Navigate to={location.state?.from || '/'} replace />

  return children
}
