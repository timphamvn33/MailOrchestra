import { useEffect, useState } from 'react'
import { Inbox, Sparkles, Trash2, Archive, Star, Mail, MailOpen, Bot, ChevronDown } from 'lucide-react'
import LandingPage, { agentCards, RobotIllustration } from './LandingPage'
import ClassifyEmails from './components/classifier/ClassifyEmails'

type Account = { email: string; gmail_connected: boolean }
type Email = { id: string; sender: string; subject: string; date: string; snippet: string; body: string; starred: boolean }
type EmailPage = { messages: Email[]; next_page_token: string | null }

const agents = ['Classify Emails', 'Manage The Bills', 'Manage the Appointments', 'Q/A'] as const
type Page = 'Emails' | (typeof agents)[number]

async function api<T>(path: string, init?: RequestInit, onUnauthorized?: () => void): Promise<T> {
  const response = await fetch(path, { credentials: 'include', ...init })
  if (response.status === 401) {
    if (onUnauthorized) onUnauthorized()
    throw new Error('Session expired. Please sign in again.')
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    const detail = typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string'
      ? body.detail : `Request failed (${response.status})`
    throw new Error(detail)
  }
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

function SkeletonLoader() {
  return (
    <div className="mt-8 grid gap-4">
      {[...Array(3)].map((_, i) => (
        <div key={i} className="rounded-2xl border border-slate-200 bg-white p-5 animate-pulse">
          <div className="h-5 w-2/3 bg-slate-200 rounded mb-3"></div>
          <div className="h-4 w-1/2 bg-slate-200 rounded mb-3"></div>
          <div className="h-4 w-full bg-slate-200 rounded mb-2"></div>
          <div className="h-4 w-5/6 bg-slate-200 rounded"></div>
        </div>
      ))}
    </div>
  )
}

function App() {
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
  const [page, setPage] = useState<Page>('Emails')
  const [agentsOpen, setAgentsOpen] = useState(false)
  const [showLanding, setShowLanding] = useState(true)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/auth/me', { signal: controller.signal, credentials: 'include' }).then(async response => {
      if (response.status === 401) return null
      if (!response.ok) throw new Error(`Unable to load account (${response.status})`)
      return response.json() as Promise<Account>
    }).then(data => setAccount(data)).catch((err: unknown) => {
      if (!controller.signal.aborted) setError(err instanceof Error ? err.message : 'Unable to load account')
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [])

  // Auto-refresh session every 10 minutes (session expires in 15 minutes)
  useEffect(() => {
    const interval = setInterval(() => {
      if (account) {
        fetch('/api/auth/me', { credentials: 'include' }).then(response => {
          if (response.status === 401) {
            setAccount(null)
            setMessages([])
            setNextPage(null)
            setPage('Emails')
            setShowLanding(false)
            setError('Session expired. Please sign in again.')
          }
        }).catch(() => {
          // Ignore errors on background refresh
        })
      }
    }, 10 * 60 * 1000) // 10 minutes
    return () => clearInterval(interval)
  }, [account])

  // Auto-reload messages when filters change
  useEffect(() => {
    if (account?.gmail_connected && messages.length === 0 && !loadingMessages) {
      void loadMessages()
    }
  }, [sort, startDate, endDate])

  async function submitAccount(event: React.FormEvent) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await api(`/api/auth/${signup ? 'signup' : 'login'}`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      setAccount(await api<Account>('/api/auth/me'))
      setPassword('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in')
    } finally { setBusy(false) }
  }

  async function connect() {
    setBusy(true)
    setError('')
    try {
      const result = await api<{ authorization_url: string }>('/api/auth/google/start', { method: 'POST' }, handleUnauthorized)
      window.location.assign(result.authorization_url)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect Gmail')
      setBusy(false)
    }
  }

  async function loadMessages(token?: string) {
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
      const result = await api<EmailPage>(`/api/gmail/unread${query ? '?' + query : ''}`, undefined, handleUnauthorized)
      setMessages(previous => token ? [...previous, ...result.messages] : result.messages)
      setNextPage(result.next_page_token)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load messages')
    } finally { setLoadingMessages(false) }
  }

  async function logout() {
    setBusy(true)
    setError('')
    try {
      await api<void>('/api/auth/logout', { method: 'POST' })
      setAccount(null)
      setMessages([])
      setNextPage(null)
      setPage('Emails')
      setShowLanding(true)
      window.scrollTo(0, 0)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign out')
    } finally { setBusy(false) }
  }

  function handleUnauthorized() {
    setError('Session expired. Please sign in again.')
    setAccount(null)
    setMessages([])
    setNextPage(null)
    setPage('Emails')
    setShowLanding(false)
  }

  async function deleteMessage(messageId: string) {
    setError('')
    setDeletingMessages(previous => [...previous, messageId])
    try {
      await api<{ success: boolean }>(`/api/gmail/messages/${messageId}`, { method: 'DELETE' }, handleUnauthorized)
      setMessages(previous => previous.filter(m => m.id !== messageId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to move message to Trash')
    } finally { setDeletingMessages(previous => previous.filter(id => id !== messageId)) }
  }

  async function markAsRead(messageId: string) {
    setError('')
    try {
      await api<{ success: boolean }>(`/api/gmail/messages/${messageId}/read`, { method: 'POST' }, handleUnauthorized)
      setMessages(previous => previous.filter(m => m.id !== messageId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark as read')
    }
  }

  async function markAsUnread(messageId: string) {
    setError('')
    try {
      await api<{ success: boolean }>(`/api/gmail/messages/${messageId}/unread`, { method: 'POST' }, handleUnauthorized)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to mark as unread')
    }
  }

  async function archiveMessage(messageId: string) {
    setError('')
    setArchivingMessages(previous => [...previous, messageId])
    try {
      await api<{ success: boolean }>(`/api/gmail/messages/${messageId}/archive`, { method: 'POST' }, handleUnauthorized)
      setMessages(previous => previous.filter(m => m.id !== messageId))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to archive message')
    } finally { setArchivingMessages(previous => previous.filter(id => id !== messageId)) }
  }

  async function starMessage(message: Email) {
    setError('')
    setStarringMessages(previous => [...previous, message.id])
    try {
      const result = await api<{ success: boolean; starred: boolean }>(`/api/gmail/messages/${message.id}/star?starred=${!message.starred}`, { method: 'POST' }, handleUnauthorized)
      setMessages(previous => previous.map(item => item.id === message.id ? { ...item, starred: result.starred } : item))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update star')
    } finally { setStarringMessages(previous => previous.filter(id => id !== message.id)) }
  }

  const button = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50'
  const actionButton = 'p-2 hover:bg-gray-100 rounded-lg transition-colors'

  function openAccount(createAccount: boolean) {
    setSignup(createAccount)
    setPage('Emails')
    setError('')
    setShowLanding(false)
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
    }
    window.scrollTo(0, 0)
  }

  if (loading) return <main className="min-h-screen p-8">Loading account...</main>
  if (!account && showLanding && !error) {
    return <LandingPage onSignIn={() => openAccount(false)} onGetStarted={() => openAccount(true)} />
  }

  return (
    <div className="min-h-screen w-full sm:flex">
      {account && <aside className="border-b border-slate-200 bg-white px-4 py-5 sm:min-h-screen sm:w-60 sm:shrink-0 sm:border-r sm:border-b-0 sm:px-4 sm:py-8">
        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wide text-slate-500">Workspace</p>
        <nav aria-label="Main navigation" className="grid gap-1">
          <button type="button" aria-current={page === 'Emails' ? 'page' : undefined} onClick={() => setPage('Emails')} className={`flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium ${page === 'Emails' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'}`}>
            <Inbox size={18} aria-hidden="true" /> Emails
          </button>
          <button type="button" aria-expanded={agentsOpen} aria-controls="agent-navigation" onClick={() => setAgentsOpen(!agentsOpen)} className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100">
            <Bot size={18} aria-hidden="true" /> Agents <ChevronDown size={16} aria-hidden="true" className={`ml-auto transition-transform ${agentsOpen ? 'rotate-180' : ''}`} />
          </button>
          <ul id="agent-navigation" hidden={!agentsOpen} className="space-y-1 pl-4">
            {agents.map(agent => (
              <li key={agent}>
                <button type="button" aria-current={page === agent ? 'page' : undefined} onClick={() => setPage(agent)} className={`w-full rounded-lg px-3 py-2 text-left text-sm ${page === agent ? 'bg-indigo-50 font-medium text-indigo-700' : 'text-slate-600 hover:bg-slate-100'}`}>
                  {agent}
                </button>
              </li>
            ))}
          </ul>
        </nav>
      </aside>}
    <main className={`min-h-screen min-w-0 flex-1 px-4 py-8 sm:px-10 sm:py-16 ${!account ? 'mx-auto w-full max-w-7xl' : ''}`}>
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-600 p-2 text-white"><Sparkles size={21} /></div>
          <span className="text-lg font-semibold">MailOrchestra</span>
        </div>
        {account ? <button className="text-sm text-indigo-700" disabled={busy} onClick={() => void logout()}>Sign out</button> : (
          <button className="text-sm text-indigo-700" onClick={() => { setError(''); setShowLanding(true); window.scrollTo(0, 0) }}>Back to home</button>
        )}
      </header>
      {page === 'Emails' ? <section className="mt-14">
        <h1 className="text-3xl font-semibold tracking-tight">{account ? 'Your inbox, orchestrated.' : signup ? 'Create your account.' : 'Welcome back.'}</h1>
        <p className="mt-3 text-slate-600">{account ? 'Connect Gmail to read and prepare your unread inbox emails for analysis. Your messages remain unread.' : 'Use your MailOrchestra account to sign in. You can connect Gmail separately through Google afterward.'}</p>
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {loading ? <p className="mt-8">Loading account...</p> : !account ? (
          <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
            <form onSubmit={event => void submitAccount(event)} className="grid w-full max-w-sm gap-4 rounded-2xl border border-slate-200 bg-white p-6">
              <h2 className="text-xl font-semibold">{signup ? 'Create account' : 'Sign in'}</h2>
              <label className="grid gap-1 text-sm">Email<input className="rounded border border-slate-300 p-2" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
              <label className="grid gap-1 text-sm">MailOrchestra password<input className="rounded border border-slate-300 p-2" type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={8} maxLength={128} required value={password} onChange={event => setPassword(event.target.value)} /></label>
              <button className={button} disabled={busy}>{signup ? 'Create account' : 'Sign in'}</button>
              <button type="button" className="text-left text-sm text-indigo-700" onClick={() => { setSignup(!signup); setError('') }}>
                {signup ? 'Already have an account? Sign in' : 'New here? Create an account'}
              </button>
            </form>
            <aside aria-labelledby="about-mailorchestra" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-800 p-6 text-white shadow-xl shadow-indigo-950/10 sm:p-10">
              <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-indigo-400/20 blur-3xl" />
              <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-cyan-300/10 blur-3xl" />
              <div className="relative">
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl border border-white/20 bg-white/10 p-3 text-indigo-100"><Sparkles size={24} aria-hidden="true" /></div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-200">Meet</p>
                    <p className="text-lg font-semibold">MailOrchestra</p>
                  </div>
                </div>
                <div className="mt-8 grid items-center gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,13rem)]">
                  <div>
                    <h2 id="about-mailorchestra" className="max-w-md text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Your life, organized by AI.</h2>
                    <p className="mt-4 max-w-md text-sm leading-6 text-indigo-100">Our vision is a personal AI assistant that helps manage emails, track bills, organize appointments, and get things done in one place.</p>
                    <p className="mt-4 inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100">AI agents are in development</p>
                  </div>
                  <div className="mx-auto w-full max-w-[13rem]"><RobotIllustration /></div>
                </div>
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-5">
                  {agentCards.map(agent => (
                    <div key={agent.title} className="rounded-xl border border-white/10 bg-white/5 p-3">
                      <agent.icon size={19} className="text-cyan-200" aria-hidden="true" />
                      <p className="mt-2 text-xs font-medium leading-4 text-indigo-50">{agent.title}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-6 grid gap-3 border-t border-white/15 pt-6 text-sm text-indigo-100 sm:grid-cols-3">
                  <p>Smarter email management</p>
                  <p>Bills and appointments, in view</p>
                  <p>AI assistance when you need it</p>
                </div>
              </div>
            </aside>
          </div>
        ) : (
          <div className="mt-8">
            <p className="text-sm text-slate-600 [overflow-wrap:anywhere]">Signed in as {account.email}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button className={button} disabled={busy || loadingMessages} onClick={() => void connect()}>{account.gmail_connected ? 'Reconnect Gmail' : 'Connect Gmail'}</button>
              {account.gmail_connected && <button className={button} disabled={busy || loadingMessages || archivingMessages.length > 0} onClick={() => void loadMessages()}><Inbox className="mr-2 inline" size={16} />Load unread inbox email</button>}
            </div>
            
            {/* Filter and Sort Controls */}
            {account.gmail_connected && messages.length > 0 && (
              <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
                <h3 className="mb-4 text-sm font-semibold text-slate-700">Filter & Sort</h3>
                <fieldset disabled={archivingMessages.length > 0} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  {/* Sort */}
                  <label className="grid gap-1 text-sm">
                    <span className="font-medium text-slate-600">Sort by</span>
                    <select
                      value={sort}
                      onChange={(e) => { setSort(e.target.value as 'latest' | 'oldest'); setMessages([]); setNextPage(null) }}
                      className="rounded border border-slate-300 p-2 text-sm"
                    >
                      <option value="latest">Latest first</option>
                      <option value="oldest">Oldest first</option>
                    </select>
                  </label>
                  
                  {/* Start Date */}
                  <label className="grid gap-1 text-sm">
                    <span className="font-medium text-slate-600">From date</span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) => { setStartDate(e.target.value); setMessages([]); setNextPage(null) }}
                      className="rounded border border-slate-300 p-2 text-sm"
                    />
                  </label>
                  
                  {/* End Date */}
                  <label className="grid gap-1 text-sm">
                    <span className="font-medium text-slate-600">To date</span>
                    <input
                      type="date"
                      value={endDate}
                      onChange={(e) => { setEndDate(e.target.value); setMessages([]); setNextPage(null) }}
                      className="rounded border border-slate-300 p-2 text-sm"
                    />
                  </label>
                  
                  {/* Clear Filters */}
                  <div className="flex items-end">
                    <button
                      onClick={() => { setSort('latest'); setStartDate(''); setEndDate(''); setMessages([]); setNextPage(null) }}
                      className="text-sm text-indigo-700 hover:text-indigo-800 font-medium w-full text-left"
                    >
                      Clear filters
                    </button>
                  </div>
                </fieldset>
              </div>
            )}
            
            {loadingMessages ? (
              <SkeletonLoader />
            ) : (
              <div className="mt-8 grid gap-4">
                {messages.length === 0 && account.gmail_connected ? (
                  <p className="text-center text-slate-500 py-8">No messages found. Try adjusting your filters.</p>
                ) : (
                  messages.map(message => (
                    <article key={message.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                      <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
                        <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                          <h2 className="font-semibold">{message.subject || '(No subject)'}</h2>
                          <p className="mt-1 text-sm text-slate-600">{message.sender} · {message.date}</p>
                          <p className="mt-3 text-sm text-slate-600">{message.snippet}</p>
                          {message.body && <details className="mt-3 text-sm"><summary className="cursor-pointer text-indigo-700">Prepared message</summary><p className="mt-2 whitespace-pre-wrap">{message.body}</p></details>}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button onClick={() => void markAsRead(message.id)} title="Mark as read" className={`${actionButton} text-slate-500 hover:text-indigo-600`}><MailOpen size={18} /></button>
                          <button onClick={() => void markAsUnread(message.id)} title="Mark as unread" className={`${actionButton} text-slate-500 hover:text-blue-600`}><Mail size={18} /></button>
                          <button onClick={() => void archiveMessage(message.id)} disabled={archivingMessages.includes(message.id)} title="Archive" aria-label="Archive message" className={`${actionButton} text-slate-500 hover:text-yellow-600 disabled:opacity-50`}><Archive size={18} /></button>
                          <button onClick={() => void starMessage(message)} disabled={starringMessages.includes(message.id)} title={message.starred ? 'Unstar' : 'Star'} aria-label={message.starred ? 'Unstar message' : 'Star message'} aria-pressed={message.starred} className={`${actionButton} ${message.starred ? 'text-yellow-500' : 'text-slate-500 hover:text-yellow-500'} disabled:opacity-50`}><Star size={18} fill={message.starred ? 'currentColor' : 'none'} /></button>
                          <button onClick={() => void deleteMessage(message.id)} disabled={deletingMessages.includes(message.id)} title="Move to Trash" aria-label="Move message to Trash" className={`${actionButton} text-slate-500 hover:text-red-600 disabled:opacity-50`}><Trash2 size={18} /></button>
                        </div>
                      </div>
                    </article>
                  ))
                )}
              </div>
            )}
            {!loadingMessages && nextPage && <button className={`${button} mt-5`} disabled={busy || loadingMessages || archivingMessages.length > 0} onClick={() => void loadMessages(nextPage)}>Load more</button>}
          </div>
        )}
      </section> : page === 'Classify Emails' ? <ClassifyEmails /> : (
        <section className="mt-14">
          <h1 className="text-3xl font-semibold tracking-tight">{page}</h1>
          <p className="mt-3 text-slate-600">This agent is not available yet.</p>
        </section>
      )}
    </main>
    </div>
  )
}

export default App
