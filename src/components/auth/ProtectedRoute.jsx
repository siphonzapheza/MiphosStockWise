import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../lib/AuthProvider'
import EmptyState from '../ui/EmptyState'
import { PageLoader } from '../ui/Spinner'
import { ShieldAlert } from 'lucide-react'

export default function ProtectedRoute({ requireOwner = false }) {
  const { user, profile, loading, authError } = useAuth()
  const location = useLocation()

  if (loading) {
    return <PageLoader />
  }

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  // Signed in but has no profile yet — the registration flow redirects them to
  // finish setup; here we simply hold them away from app pages.
  if (!profile) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <EmptyState
          icon={ShieldAlert}
          title="Account not ready"
          description={authError || 'This account is not linked to a business profile. Contact the business owner.'}
        />
      </div>
    )
  }

  if (requireOwner && profile.role !== 'owner') {
    return (
      <EmptyState
        icon={ShieldAlert}
        title="Owners only"
        description="This page is reserved for the business owner. If you need access, ask the owner."
      />
    )
  }

  return <Outlet />
}
