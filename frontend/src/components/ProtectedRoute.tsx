import { Navigate, Outlet } from 'react-router-dom'

type Account = {
  email: string
  gmail_connected: boolean
}

type ProtectedRouteProps = {
  account: Account | null
}

export default function ProtectedRoute({ account }: ProtectedRouteProps) {
  if (!account) {
    return <Navigate to="/login" replace />
  }

  return <Outlet />
}
