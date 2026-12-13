// Shows children only to Admins and Turf owners; everyone else gets the 404 page, so the
// dashboard doesn't reveal that it exists. Wrap it in ProtectedRoute. Props: children
import { canManageTurfs } from '@turftime/shared'
import LoadingScreen from '@/components/LoadingScreen'
import { useMe } from '@/lib/useMe'
import NotFound from '@/pages/NotFound'

export default function DashboardRoute({ children }) {
  const { me, loading } = useMe()

  if (loading) return <LoadingScreen />
  if (!canManageTurfs(me)) return <NotFound />
  return children
}
