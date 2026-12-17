import { useCallback, useEffect, useRef, useState } from 'react'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import LandingPage from './LandingPage'
import DashboardLayout from './components/DashboardLayout'
import ProtectedRoute from './components/ProtectedRoute'
import LoginPage from './pages/LoginPage'
import MessagesWorkspace from './pages/MessagesWorkspace'
import { type Email } from './pages/MessagesPage'
import Logo from './components/Logo'

const PAGE_SIZE = 25

type Account = { email: string; gmail_connected: boolean }
type EmailPage = {
  messages: Email[]
  next_page_token: string | null
  page_size?: number
  total_count?: number
}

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
  const [selectedEmail, setSelectedEmail] = useState<Email | null>(null)
  const [loadingDetail, setLoadingDetail] = useState(false)
  const [detailError, setDetailError] = useState('')
  const [starringMessages, setStarringMessages] = useState<string[]>([])
  const [deletingMessages, setDeletingMessages] = useState<string[]>([])
  const [archivingMessages, setArchivingMessages] = useState<string[]>([])
  const [nextPage, setNextPage] = useState<string | null>(null)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageTokens, setPageTokens] = useState<(string | null)[]>([null])
  const [sort, setSort] = useState<'latest' | 'oldest'>('latest')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')

  const pageTokensRef = useRef<(string | null)[]>([null])
  pageTokensRef.current = pageTokens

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

  const resetPagination = useCallback(() => {
    setMessages([])
    setSelectedEmail(null)
    setDetailError('')
    setNextPage(null)
    setCurrentPage(1)
    setPageTokens([null])
  }, [])

  const clearSession = useCallback((message = 'Session expired. Please sign in again.') => {
    setAccount(null)
    setMessages([])
    setSelectedEmail(null)
    setDetailError('')
    setNextPage(null)
    setCurrentPage(1)
    setPageTokens([null])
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

  const loadMessages = useCallback(async (targetPage = 1, explicitToken?: string | null) => {
    setLoadingMessages(true)
    setError('')

    const tokenToUse =
      explicitToken !== undefined
        ? explicitToken
        : (pageTokensRef.current[targetPage - 1] ?? null)

    try {
      const params = new URLSearchParams()
      params.append('inbox_only', 'true')
      params.append('page_size', String(PAGE_SIZE))
      if (tokenToUse) params.append('page_token', tokenToUse)
      params.append('sort', sort)
      if (startDate) params.append('start_date', startDate)
      if (endDate) params.append('end_date', endDate)

      const query = params.toString()
      const result = await api<EmailPage>(
        `/api/gmail/unread${query ? `?${query}` : ''}`,
        undefined,
        () => clearSession(),
      )

      setMessages(result.messages.slice(0, PAGE_SIZE))
      setNextPage(result.next_page_token)
      setCurrentPage(targetPage)

      setPageTokens(prev => {
        const updated = [...prev]
        updated[targetPage - 1] = tokenToUse
        if (result.next_page_token) {
          updated[targetPage] = result.next_page_token
        }
        return updated
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages')
    } finally {
      setLoadingMessages(false)
    }
  }, [sort, startDate, endDate, clearSession])

  const loadMessageDetail = useCallback(async (messageId: string) => {
    // Clicking the already-open email toggles it closed without another request.
    if (selectedEmail?.id === messageId) {
      setSelectedEmail(null)
      setDetailError('')
      return
    }

    setLoadingDetail(true)
    setDetailError('')
    const summaryFallback = messages.find(item => item.id === messageId) ?? null
    setSelectedEmail(summaryFallback)

    try {
      const fullMessage = await api<Email>(
        `/api/gmail/messages/${messageId}`,
        undefined,
        () => clearSession(),
      )
      setSelectedEmail(fullMessage)
      setMessages(previous => previous.map(item => (item.id === messageId ? { ...item, ...fullMessage } : item)))
    } catch (err) {
      setDetailError(err instanceof Error ? err.message : 'Unable to load email detail')
    } finally {
      setLoadingDetail(false)
    }
  }, [clearSession, messages, selectedEmail])

  // Load inbox messages when the user opens Messages or changes a filter.
  useEffect(() => {
    if (
      location.pathname === '/messages' &&
      account?.gmail_connected
    ) {
      void loadMessages(1, null)
    }
  }, [location.pathname, account?.gmail_connected, sort, startDate, endDate, loadMessages])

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
      resetPagination()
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

  async function logout() {
    setBusy(true)
    setError('')

    try {
      await api<void>('/api/auth/logout', { method: 'POST' })
      setAccount(null)
      resetPagination()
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
      if (selectedEmail?.id === messageId) setSelectedEmail(null)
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
      if (selectedEmail?.id === messageId) setSelectedEmail(null)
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
      if (selectedEmail?.id === messageId) setSelectedEmail(null)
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
      if (selectedEmail?.id === message.id) {
        setSelectedEmail(prev => (prev ? { ...prev, starred: result.starred } : null))
      }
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
                <a onClick={() => navigate('/')} className="text-lg font-semibold cursor-pointer" aria-label="MailOrchestra home"><Logo /></a>
              </div>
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
        <Route
          element={
            <DashboardLayout
              account={account!}
              busy={busy}
              onLogout={logout}
              error={error}
              loadingMessages={loadingMessages}
              hasMessages={messages.length > 0}
              actionsDisabled={archivingMessages.length > 0}
              sort={sort}
              startDate={startDate}
              endDate={endDate}
              onConnect={() => void connect()}
              onLoadMessages={token => void loadMessages(1, token)}
              onSortChange={value => {
                setSort(value)
                resetPagination()
              }}
              onStartDateChange={value => {
                setStartDate(value)
                resetPagination()
              }}
              onEndDateChange={value => {
                setEndDate(value)
                resetPagination()
              }}
              onClearFilters={() => {
                setSort('latest')
                setStartDate('')
                setEndDate('')
                resetPagination()
              }}
            />
          }
        >
          <Route
            path="/messages"
            element={
              <MessagesWorkspace
                account={account!}
                loadingMessages={loadingMessages}
                messages={messages}
                selectedEmail={selectedEmail}
                loadingDetail={loadingDetail}
                detailError={detailError}
                onSelectEmail={messageId => void loadMessageDetail(messageId)}
                onCloseEmailDetail={() => {
                  setSelectedEmail(null)
                  setDetailError('')
                }}
                nextPage={nextPage}
                currentPage={currentPage}
                totalKnownPages={pageTokens.length}
                hasNextPage={Boolean(nextPage)}
                onPageChange={page => void loadMessages(page)}
                error={error}
                starringMessages={starringMessages}
                deletingMessages={deletingMessages}
                archivingMessages={archivingMessages}
                onMarkAsRead={id => void markAsRead(id)}
                onMarkAsUnread={id => void markAsUnread(id)}
                onArchive={id => void archiveMessage(id)}
                onStar={message => void starMessage(message)}
                onDelete={id => void deleteMessage(id)}
              />
            }
          />
        </Route>
      </Route>

      {/* Unknown URLs go to the appropriate public or authenticated page. */}
      <Route path="*" element={<Navigate to={account ? '/messages' : '/'} replace />} />
    </Routes>
  )
}

export default App