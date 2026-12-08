import { useEffect, useState } from 'react'
import { Inbox, Sparkles } from 'lucide-react'

type Account = { email: string; gmail_connected: boolean }
type Email = { id: string; sender: string; subject: string; date: string; snippet: string; body: string }
type EmailPage = { messages: Email[]; next_page_token: string | null }

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(path, init)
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
  const [nextPage, setNextPage] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/auth/me', { signal: controller.signal }).then(async response => {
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
      const result = await api<{ authorization_url: string }>('/api/auth/google/start', { method: 'POST' })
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
      const query = token ? `?page_token=${encodeURIComponent(token)}` : ''
      const result = await api<EmailPage>(`/api/gmail/unread${query}`)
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
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign out')
    } finally { setBusy(false) }
  }

  const button = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50'
  return (
    <main className="mx-auto max-w-5xl px-6 py-10 sm:px-10 sm:py-16">
      <header className="flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-indigo-600 p-2 text-white"><Sparkles size={21} /></div>
          <span className="text-lg font-semibold">MailOrchestra</span>
        </div>
        {account && <button className="text-sm text-indigo-700" disabled={busy} onClick={() => void logout()}>Sign out</button>}
      </header>
      <section className="mt-14">
        <h1 className="text-3xl font-semibold tracking-tight">Your inbox, orchestrated.</h1>
        <p className="mt-3 text-slate-600">Connect Gmail to read and prepare your unread emails for analysis. Your messages remain unread.</p>
        {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}
        {loading ? <p className="mt-8">Loading account...</p> : !account ? (
          <form onSubmit={event => void submitAccount(event)} className="mt-8 grid max-w-sm gap-4 rounded-2xl border border-slate-200 bg-white p-6">
            <h2 className="text-xl font-semibold">{signup ? 'Create account' : 'Sign in'}</h2>
            <label className="grid gap-1 text-sm">Email<input className="rounded border border-slate-300 p-2" type="email" autoComplete="email" required value={email} onChange={event => setEmail(event.target.value)} /></label>
            <label className="grid gap-1 text-sm">Password<input className="rounded border border-slate-300 p-2" type="password" autoComplete={signup ? 'new-password' : 'current-password'} minLength={8} maxLength={128} required value={password} onChange={event => setPassword(event.target.value)} /></label>
            <button className={button} disabled={busy}>{signup ? 'Create account' : 'Sign in'}</button>
            <button type="button" className="text-left text-sm text-indigo-700" onClick={() => { setSignup(!signup); setError('') }}>
              {signup ? 'Already have an account? Sign in' : 'New here? Create an account'}
            </button>
          </form>
        ) : (
          <div className="mt-8">
            <p className="text-sm text-slate-600">Signed in as {account.email}</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
            <button className={button} disabled={busy || loadingMessages} onClick={() => void connect()}>{account.gmail_connected ? 'Reconnect Gmail' : 'Connect Gmail'}</button>
            {account.gmail_connected && <button className={button} disabled={busy || loadingMessages} onClick={() => void loadMessages()}><Inbox className="mr-2 inline" size={16} />Load unread email</button>}
            </div>
          {loadingMessages ? (
            <SkeletonLoader />
          ) : (
            <div className="mt-8 grid gap-4">
              {messages.map(message => (
                <article key={message.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                  <h2 className="font-semibold">{message.subject || '(No subject)'}</h2>
                  <p className="mt-1 text-sm text-slate-600">{message.sender} · {message.date}</p>
                  <p className="mt-3 text-sm text-slate-600">{message.snippet}</p>
                  {message.body && <details className="mt-3 text-sm"><summary className="cursor-pointer text-indigo-700">Prepared message</summary><p className="mt-2 whitespace-pre-wrap">{message.body}</p></details>}
                </article>
              ))}
            </div>
          )}
          {!loadingMessages && nextPage && <button className={`${button} mt-5`} disabled={busy || loadingMessages} onClick={() => void loadMessages(nextPage)}>Load more</button>}
          </div>
        )}
      </section>
    </main>
  )
}

export default App
