import { useCallback, useEffect, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import LandingPage from './LandingPage'
import ClassifyEmails from './components/classifier/ClassifyEmails'
import DashboardLayout from './components/DashboardLayout'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import MessagesWorkspace from './pages/MessagesWorkspace'
import {type Email} from './pages/MessagesPage'

type Account = { email: string; gmail_connected: boolean }
type EmailPage = { messages: Email[]; next_page_token: string | null }

async function api<T>(
  path: string,
  init?: RequestInit,
  onUnauthorized?: () => void,
): Promise<T> {
  const response = await fetch(path, { credentials: 'include', ...init })

  if (response.status === 401) {
    onUnauthorized?.()
    throw new Error('Session expired. Please sign in again.')
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    const detail =
      typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string'
        ? body.detail
        : `Request failed (${response.status})`
    throw new Error(detail)
  }

  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function App() {
  const navigate = useNavigate()
  const location = useLocation()

  const [account, setAccount] = useState<Account | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [loadingMessages, setLoadingMessages] = useState(false)
  const [error, setError] = useState('')
  const [signup, setSignup] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')

  const [messages, setMessages] = useState<Email[]>([])
  const [starringMessages, setStarringMessages] = useState<string[]>([])
  const [deletingMessages, setDeletingMessages] = useState<string[]>([])
  const [archivingMessages, setArchivingMessages] = useState<string[]>([])
  const [nextPage, setNextPage] = useState<string | null>(null)
  const [sort, setSort] = useState<'latest' | 'oldest'>('latest')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  // Restore the existing server-side session when the application starts.
  useEffect(() => {
    const controller = new AbortController()

    fetch('/api/auth/me', { signal: controller.signal, credentials: 'include' })
      .then(async response => {
        if (response.status === 401) return null
        if (!response.ok) throw new Error(`Unable to load account (${response.status})`)
        return response.json() as Promise<Account>
      })
      .then(data => setAccount(data))
      .catch((err: unknown) => {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Unable to load account')
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })

    return () => controller.abort()
  }, [])

  const clearSession = useCallback((message = 'Session expired. Please sign in again.') => {
    setAccount(null)
    setMessages([])
    setNextPage(null)
    setError(message)
    navigate('/login', { replace: true })
  }, [navigate])

  // Refresh the session periodically while the user is signed in.
  useEffect(() => {
    if (!account) return

    const interval = window.setInterval(() => {
      fetch('/api/auth/me', { credentials: 'include' })
        .then(response => {
          if (response.status === 401) clearSession()
        })
        .catch(() => {
          // Ignore transient network errors during background refresh.
        })
    }, 10 * 60 * 1000)

    return () => window.clearInterval(interval)
  }, [account, clearSession])

  async function submitAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError('')

    try {
      await api(`/api/auth/${signup ? 'signup' : 'login'}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })

      const authenticatedAccount = await api<Account>('/api/auth/me')
      setAccount(authenticatedAccount)
      setPassword('')
      setMessages([])
      setNextPage(null)
      navigate('/messages', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in')
    } finally {
      setBusy(false)
    }
  }

  async function connect() {
    setBusy(true)
    setError('')

    try {
      const result = await api<{ authorization_url: string }>(
        '/api/auth/google/start',
        { method: 'POST' },
        () => clearSession(),
      )
      window.location.assign(result.authorization_url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect Gmail')
      setBusy(false)
    }
  }

  const loadMessages = useCallback(async (token?: string) => {
    setLoadingMessages(true)
    setError('')

    try {
      const params = new URLSearchParams()
      params.append('inbox_only', 'true')
      if (token) params.append('page_token', token)
      params.append('sort', sort)
      if (startDate) params.append('start_date', startDate)
      if (endDate) params.append('end_date', endDate)

      const query = params.toString()
      const result = await api<EmailPage>(
        `/api/gmail/unread${query ? `?${query}` : ''}`,
        undefined,
        () => clearSession(),
      )

      setMessages(previous => token ? [...previous, ...result.messages] : result.messages)
      setNextPage(result.next_page_token)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages')
    } finally {
      setLoadingMessages(false)
    }
  }, [sort, startDate, endDate, clearSession])

  // Load inbox messages when the user opens Messages or changes a filter.
  useEffect(() => {
    if (
      location.pathname === '/messages' &&
      account?.gmail_connected
    ) {
      void loadMessages()
    }
  }, [location.pathname, account?.gmail_connected, sort, startDate, endDate, loadMessages])

  async function logout() {
    setBusy(true)
    setError('')

    try {
      await api<void>('/api/auth/logout', { method: 'POST' })
      setAccount(null)
      setMessages([])
      setNextPage(null)
      setPassword('')
      navigate('/', { replace: true })
      window.scrollTo(0, 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign out')
    } finally {
      setBusy(false)
    }
  }

  async function deleteMessage(messageId: string) {
    setError('')
    setDeletingMessages(previous => [...previous, messageId])

    try {
      await api(`/api/gmail/messages/${messageId}`, { method: 'DELETE' }, () => clearSession())
      setMessages(previous => previous.filter(message => message.id !== messageId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to move message to Trash')
    } finally {
      setDeletingMessages(previous => previous.filter(id => id !== messageId))
    }
  }

  async function markAsRead(messageId: string) {
    setError('')
    try {
      await api(`/api/gmail/messages/${messageId}/read`, { method: 'POST' }, () => clearSession())
      setMessages(previous => previous.filter(message => message.id !== messageId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark as read')
    }
  }

  async function markAsUnread(messageId: string) {
    setError('')
    try {
      await api(`/api/gmail/messages/${messageId}/unread`, { method: 'POST' }, () => clearSession())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark as unread')
    }
  }

  async function archiveMessage(messageId: string) {
    setError('')
    setArchivingMessages(previous => [...previous, messageId])

    try {
      await api(`/api/gmail/messages/${messageId}/archive`, { method: 'POST' }, () => clearSession())
      setMessages(previous => previous.filter(message => message.id !== messageId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive message')
    } finally {
      setArchivingMessages(previous => previous.filter(id => id !== messageId))
    }
  }

  async function starMessage(message: Email) {
    setError('')
    setStarringMessages(previous => [...previous, message.id])

    try {
      const result = await api<{ success: boolean; starred: boolean }>(
        `/api/gmail/messages/${message.id}/star?starred=${!message.starred}`,
        { method: 'POST' },
        () => clearSession(),
      )
      setMessages(previous => previous.map(item =>
        item.id === message.id ? { ...item, starred: result.starred } : item,
      ))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update star')
    } finally {
      setStarringMessages(previous => previous.filter(id => id !== message.id))
    }
  }

  if (loading) {
    return <main className="min-h-screen p-8">Loading account...</main>
  }

  return (
    <Routes>
      {/* Public landing page */}
      <Route
        path="/"
        element={
          <LandingPage
            onSignIn={() => {
              setSignup(false)
              setError('')
              navigate('/login')
            }}
            onGetStarted={() => {
              setSignup(true)
              setError('')
              navigate('/login')
            }}
          />
        }
      />

      {/* Public authentication page */}
      <Route
        path="/login"
        element={account ? <Navigate to="/messages" replace /> : (
          <div className="mx-auto min-h-screen w-full max-w-7xl px-4 py-8 sm:px-10 sm:py-16">
            <header className="mb-8 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-indigo-600 p-2 text-white">✦</div>
                <span className="text-lg font-semibold">MailOrchestra</span>
              </div>
              <button
                type="button"
                className="text-sm text-indigo-700"
                onClick={() => {
                  setError('')
                  navigate('/')
                }}
              >
                Back to home
              </button>
            </header>
            <LoginPage
              signup={signup}
              email={email}
              password={password}
              busy={busy}
              error={error}
              onEmailChange={setEmail}
              onPasswordChange={setPassword}
              onSubmit={submitAccount}
              onToggleSignup={() => {
                setSignup(value => !value)
                setError('')
              }}
            />
          </div>
        )}
      />

      {/* Authenticated application routes */}
      <Route element={<ProtectedRoute account={account} />}>
        <Route element={<DashboardLayout account={account!} busy={busy} onLogout={logout} />}>
          <Route
            path="/messages"
            element={
              <MessagesWorkspace
                account={account!}
                busy={busy}
                loadingMessages={loadingMessages}
                messages={messages}
                nextPage={nextPage}
                error={error}
                sort={sort}
                startDate={startDate}
                endDate={endDate}
                starringMessages={starringMessages}
                deletingMessages={deletingMessages}
                archivingMessages={archivingMessages}
                onConnect={() => void connect()}
                onLoadMessages={token => void loadMessages(token)}
                onSortChange={value => {
                  setSort(value)
                  setMessages([])
                  setNextPage(null)
                }}
                onStartDateChange={value => {
                  setStartDate(value)
                  setMessages([])
                  setNextPage(null)
                }}
                onEndDateChange={value => {
                  setEndDate(value)
                  setMessages([])
                  setNextPage(null)
                }}
                onClearFilters={() => {
                  setSort('latest')
                  setStartDate('')
                  setEndDate('')
                  setMessages([])
                  setNextPage(null)
                }}
                onMarkAsRead={id => void markAsRead(id)}
                onMarkAsUnread={id => void markAsUnread(id)}
                onArchive={id => void archiveMessage(id)}
                onStar={message => void starMessage(message)}
                onDelete={id => void deleteMessage(id)}
              />
            }
          />
          <Route path="/agents/classify-emails" element={<ClassifyEmails />} />
          <Route index element={<Navigate to="/messages" replace />} />
        </Route>
      </Route>

      {/* Unknown URLs go to the appropriate public or authenticated page. */}
      <Route path="*" element={<Navigate to={account ? '/messages' : '/'} replace />} />
    </Routes>
  )
}

export default App
