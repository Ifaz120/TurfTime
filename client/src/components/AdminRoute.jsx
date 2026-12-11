// Shows children only to Admins; everyone else gets the 404 page, so Admin pages
// don't reveal that they exist. Wrap it in ProtectedRoute. Props: children
import { isAdmin } from '@turftime/shared'
import LoadingScreen from '@/components/LoadingScreen'
import { useMe } from '@/lib/useMe'
import NotFound from '@/pages/NotFound'

export default function AdminRoute({ children }) {
  const { me, loading } = useMe()

  if (loading) return <LoadingScreen />
  if (!isAdmin(me)) return <NotFound />
  return children
}
