import { Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

// Wraps pages that need an account (organizing or editing a hike).
// Visitors who aren't logged in are sent to the Login page, which brings
// them back here after they log in.
export default function RequireAuth({ children }) {
  const { currentUser, checking } = useAuth()
  const location = useLocation()

  // After a refresh, wait until the saved login has been checked
  if (checking) {
    return (
      <p className="label-map py-20" role="status" aria-busy="true">
        Checking your login…
      </p>
    )
  }

  if (!currentUser) {
    return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  }

  return children
}
