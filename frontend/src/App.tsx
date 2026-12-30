import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes, useLocation } from 'react-router-dom'

const LivePortal = lazy(() => import('./pages/LivePortal'))
const AccountPage = lazy(() => import('./pages/AccountPage'))
const AppShell = lazy(() => import('./components/AppShell').then(m => ({ default: m.AppShell })))
import { useAuth } from './context/AuthContext'
const AiAssistantPage = lazy(() => import('./pages/AiAssistantPage').then(m => ({ default: m.AiAssistantPage })))
const AttendancePage = lazy(() => import('./pages/AttendancePage').then(m => ({ default: m.AttendancePage })))
const DashboardPage = lazy(() => import('./pages/DashboardPage').then(m => ({ default: m.DashboardPage })))
const DepartmentHubPage = lazy(() => import('./pages/DepartmentHubPage').then(m => ({ default: m.DepartmentHubPage })))
const LoginPage = lazy(() => import('./pages/LoginPage').then(m => ({ default: m.LoginPage })))
const NoticesPage = lazy(() => import('./pages/NoticesPage').then(m => ({ default: m.NoticesPage })))
const OpportunitiesPage = lazy(() => import('./pages/OpportunitiesPage').then(m => ({ default: m.OpportunitiesPage })))
const ProfilePage = lazy(() => import('./pages/ProfilePage').then(m => ({ default: m.ProfilePage })))
const ResourcesPage = lazy(() => import('./pages/ResourcesPage').then(m => ({ default: m.ResourcesPage })))
const TimetablePage = lazy(() => import('./pages/TimetablePage').then(m => ({ default: m.TimetablePage })))

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="portal-card w-full max-w-3xl p-6 md:p-8">
        <div className="h-4 w-44 rounded-full portal-loading-skeleton" />
        <div className="mt-5 h-10 w-2/3 rounded-2xl portal-loading-skeleton" />
        <div className="mt-3 h-5 w-1/2 rounded-full portal-loading-skeleton" />
        <div className="mt-8 grid gap-3 md:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div key={index} className="h-28 rounded-3xl portal-loading-skeleton" />
          ))}
        </div>
      </div>
    </div>
  )
}

function ProtectedLayout() {
  const location = useLocation()
  const { token, user, loading, sessionError, logout } = useAuth()

  if (loading) {
    return <LoadingScreen />
  }

  if (token && !user && sessionError) return <main className="recovery-screen"><section className="panel-card" style={{ padding: 28 }}><h1>Reconnect to your account</h1><p>{sessionError}</p><button className="button-primary" onClick={() => window.location.reload()}>Try again</button><button className="button-secondary" onClick={logout}>Sign out and explore preview</button></section></main>

  if (!token) {
    return <Navigate to="/login" state={{ from: location.pathname }} replace />
  }

  return (
    <AppShell>
      {token.startsWith('demo:') ? <Outlet /> : <LivePortal key={location.pathname} />}
    </AppShell>
  )
}

function PublicOnlyRoute() {
  const { token, loading } = useAuth()

  if (loading) {
    return <LoadingScreen />
  }

  return token ? <Navigate to="/dashboard" replace /> : <LoginPage />
}

export default function App() {
  return (
    <Suspense fallback={<LoadingScreen />}><Routes>
      <Route path="*" element={<Navigate to="/dashboard" replace />} />
      <Route path="/auth/callback" element={<AccountPage />} />
      <Route path="/account" element={<AccountPage />} />
      <Route path="/login" element={<PublicOnlyRoute />} />
      <Route element={<ProtectedLayout />}>
        <Route path="/" element={<Navigate to="/dashboard" replace />} />
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/timetable" element={<TimetablePage />} />
        <Route path="/notices" element={<NoticesPage />} />
        <Route path="/resources" element={<ResourcesPage />} />
        <Route path="/opportunities" element={<OpportunitiesPage />} />
        <Route path="/hub" element={<DepartmentHubPage />} />
        <Route path="/ai-assistant" element={<AiAssistantPage />} />
      </Route>
    </Routes></Suspense>
  )
}
