import { Archive, Inbox, Mail, MailOpen, Star, Trash2 } from 'lucide-react'

type Account = { email: string; gmail_connected: boolean }
export type Email = {
  id: string
  sender: string
  subject: string
  date: string
  snippet: string
  body: string
  starred: boolean
}

type MessagesPageProps = {
  account: Account
  busy: boolean
  loadingMessages: boolean
  messages: Email[]
  nextPage: string | null
  error: string
  sort: 'latest' | 'oldest'
  startDate: string
  endDate: string
  starringMessages: string[]
  deletingMessages: string[]
  archivingMessages: string[]
  onConnect: () => void
  onLoadMessages: (token?: string) => void
  onSortChange: (value: 'latest' | 'oldest') => void
  onStartDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
  onClearFilters: () => void
  onMarkAsRead: (id: string) => void
  onMarkAsUnread: (id: string) => void
  onArchive: (id: string) => void
  onStar: (message: Email) => void
  onDelete: (id: string) => void
}

function SkeletonLoader() {
  return (
    <div className="mt-8 grid gap-4">
      {[...Array(3)].map((_, index) => (
        <div key={index} className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5">
          <div className="mb-3 h-5 w-2/3 rounded bg-slate-200" />
          <div className="mb-3 h-4 w-1/2 rounded bg-slate-200" />
          <div className="mb-2 h-4 w-full rounded bg-slate-200" />
          <div className="h-4 w-5/6 rounded bg-slate-200" />
        </div>
      ))}
    </div>
  )
}

export default function MessagesPage({
  account,
  busy,
  loadingMessages,
  messages,
  nextPage,
  error,
  sort,
  startDate,
  endDate,
  starringMessages,
  deletingMessages,
  archivingMessages,
  onConnect,
  onLoadMessages,
  onSortChange,
  onStartDateChange,
  onEndDateChange,
  onClearFilters,
  onMarkAsRead,
  onMarkAsUnread,
  onArchive,
  onStar,
  onDelete,
}: MessagesPageProps) {
  const button = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50'
  const actionButton = 'rounded-lg p-2 transition-colors hover:bg-gray-100'
  const actionsDisabled = archivingMessages.length > 0

  return (
    <section className="mt-14">
      <h1 className="text-3xl font-semibold tracking-tight">Your inbox, orchestrated.</h1>
      <p className="mt-3 text-slate-600">
        Connect Gmail to read and prepare your unread inbox emails for analysis. Your messages remain unread.
      </p>

      {error && <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">{error}</p>}

      <div className="mt-8">
        <p className="text-sm text-slate-600 [overflow-wrap:anywhere]">Signed in as {account.email}</p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className={button} disabled={busy || loadingMessages} onClick={onConnect}>
            {account.gmail_connected ? 'Reconnect Gmail' : 'Connect Gmail'}
          </button>
          {account.gmail_connected && (
            <button className={button} disabled={busy || loadingMessages || actionsDisabled} onClick={() => onLoadMessages()}>
              <Inbox className="mr-2 inline" size={16} />Load unread inbox email
            </button>
          )}
        </div>

        {account.gmail_connected && messages.length > 0 && (
          <div className="mt-6 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <h3 className="mb-4 text-sm font-semibold text-slate-700">Filter &amp; Sort</h3>
            <fieldset disabled={actionsDisabled} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-slate-600">Sort by</span>
                <select value={sort} onChange={event => onSortChange(event.target.value as 'latest' | 'oldest')} className="rounded border border-slate-300 p-2 text-sm">
                  <option value="latest">Latest first</option>
                  <option value="oldest">Oldest first</option>
                </select>
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-slate-600">From date</span>
                <input type="date" value={startDate} onChange={event => onStartDateChange(event.target.value)} className="rounded border border-slate-300 p-2 text-sm" />
              </label>
              <label className="grid gap-1 text-sm">
                <span className="font-medium text-slate-600">To date</span>
                <input type="date" value={endDate} onChange={event => onEndDateChange(event.target.value)} className="rounded border border-slate-300 p-2 text-sm" />
              </label>
              <div className="flex items-end">
                <button onClick={onClearFilters} className="w-full text-left text-sm font-medium text-indigo-700 hover:text-indigo-800">Clear filters</button>
              </div>
            </fieldset>
          </div>
        )}

        {loadingMessages ? <SkeletonLoader /> : (
          <div className="mt-8 grid gap-4">
            {messages.length === 0 && account.gmail_connected ? (
              <p className="py-8 text-center text-slate-500">No messages found. Try adjusting your filters.</p>
            ) : messages.map(message => (
              <article key={message.id} className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="flex flex-col items-start gap-4 sm:flex-row sm:justify-between">
                  <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <h2 className="font-semibold">{message.subject || '(No subject)'}</h2>
                    <p className="mt-1 text-sm text-slate-600">{message.sender} · {message.date}</p>
                    <p className="mt-3 text-sm text-slate-600">{message.snippet}</p>
                    {message.body && (
                      <details className="mt-3 text-sm">
                        <summary className="cursor-pointer text-indigo-700">Prepared message</summary>
                        <p className="mt-2 whitespace-pre-wrap">{message.body}</p>
                      </details>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button onClick={() => onMarkAsRead(message.id)} title="Mark as read" aria-label="Mark as read" className={`${actionButton} text-slate-500 hover:text-indigo-600`}><MailOpen size={18} /></button>
                    <button onClick={() => onMarkAsUnread(message.id)} title="Mark as unread" aria-label="Mark as unread" className={`${actionButton} text-slate-500 hover:text-blue-600`}><Mail size={18} /></button>
                    <button onClick={() => onArchive(message.id)} disabled={archivingMessages.includes(message.id)} title="Archive" aria-label="Archive message" className={`${actionButton} text-slate-500 hover:text-yellow-600 disabled:opacity-50`}><Archive size={18} /></button>
                    <button onClick={() => onStar(message)} disabled={starringMessages.includes(message.id)} title={message.starred ? 'Unstar' : 'Star'} aria-label={message.starred ? 'Unstar message' : 'Star message'} aria-pressed={message.starred} className={`${actionButton} ${message.starred ? 'text-yellow-500' : 'text-slate-500 hover:text-yellow-500'} disabled:opacity-50`}><Star size={18} fill={message.starred ? 'currentColor' : 'none'} /></button>
                    <button onClick={() => onDelete(message.id)} disabled={deletingMessages.includes(message.id)} title="Move to Trash" aria-label="Move message to Trash" className={`${actionButton} text-slate-500 hover:text-red-600 disabled:opacity-50`}><Trash2 size={18} /></button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}

        {!loadingMessages && nextPage && (
          <button className={`${button} mt-5`} disabled={busy || loadingMessages || actionsDisabled} onClick={() => onLoadMessages(nextPage)}>
            Load more
          </button>
        )}
      </div>
    </section>
  )
}
