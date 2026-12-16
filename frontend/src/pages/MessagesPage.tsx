
import {
  Archive,
  Inbox,
  Mail,
  MailOpen,
  Star,
  Trash2,
} from 'lucide-react'

type Account = {
  email: string
  gmail_connected: boolean
}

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
    <div className="mt-5 grid gap-3 sm:mt-8 sm:gap-4">
      {[...Array(3)].map((_, index) => (
        <div
          key={index}
          className="animate-pulse rounded-xl border border-slate-200 bg-white p-3.5 sm:rounded-2xl sm:p-5"
        >
          <div className="mb-3 h-4 w-2/3 rounded bg-slate-200 sm:h-5" />
          <div className="mb-3 h-3.5 w-1/2 rounded bg-slate-200 sm:h-4" />
          <div className="mb-2 h-3.5 w-full rounded bg-slate-200 sm:h-4" />
          <div className="h-3.5 w-5/6 rounded bg-slate-200 sm:h-4" />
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
  const button =
    'inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 active:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto'

  const actionButton =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-slate-100 active:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40'

  const actionsDisabled = archivingMessages.length > 0

  return (
    <section className="min-w-0 w-full">
      {/* Page Header */}
      <div className="space-y-2">
        <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl lg:text-3xl">
          Your inbox, orchestrated.
        </h1>

        <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
          Connect Gmail to read and prepare your unread inbox emails for
          analysis. Your messages remain unread.
        </p>
      </div>

      {/* Error Message */}
      {error && (
        <p
          role="alert"
          className="mt-4 break-words rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-800 sm:mt-5 sm:text-sm"
        >
          {error}
        </p>
      )}

      {/* Gmail Connection */}
      <div className="mt-5 space-y-3 sm:mt-8">
        <p className="break-all text-xs text-slate-500 sm:text-sm">
          Signed in as{' '}
          <span className="font-medium text-slate-700">
            {account.email}
          </span>
        </p>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {!account.gmail_connected ? (
            <button
              className={button}
              disabled={busy || loadingMessages}
              onClick={onConnect}
            >
              Connect Gmail
            </button>
          ) : (
            <button
              className={button}
              disabled={busy || loadingMessages || actionsDisabled}
              onClick={() => onLoadMessages()}
            >
              <Inbox className="mr-2" size={17} />
              Load unread inbox emails
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      {account.gmail_connected && messages.length > 0 && (
        <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:mt-6 sm:p-4">
          <h3 className="mb-3 text-sm font-semibold text-slate-700">
            Filter &amp; Sort
          </h3>

          <fieldset
            disabled={actionsDisabled}
            className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-4"
          >
            {/* Sort */}
            <label className="grid min-w-0 gap-1.5 text-xs sm:text-sm">
              <span className="font-medium text-slate-600">
                Sort by
              </span>

              <select
                value={sort}
                onChange={event =>
                  onSortChange(
                    event.target.value as 'latest' | 'oldest'
                  )
                }
                className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              >
                <option value="latest">Latest first</option>
                <option value="oldest">Oldest first</option>
              </select>
            </label>

            {/* Start Date */}
            <label className="grid min-w-0 gap-1.5 text-xs sm:text-sm">
              <span className="font-medium text-slate-600">
                From date
              </span>

              <input
                type="date"
                value={startDate}
                onChange={event =>
                  onStartDateChange(event.target.value)
                }
                className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>

            {/* End Date */}
            <label className="grid min-w-0 gap-1.5 text-xs sm:text-sm">
              <span className="font-medium text-slate-600">
                To date
              </span>

              <input
                type="date"
                value={endDate}
                onChange={event =>
                  onEndDateChange(event.target.value)
                }
                className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
              />
            </label>

            {/* Clear Filters */}
            <div className="flex items-end">
              <button
                type="button"
                onClick={onClearFilters}
                className="min-h-10 text-sm font-medium text-indigo-700 transition-colors hover:text-indigo-800"
              >
                Clear filters
              </button>
            </div>
          </fieldset>
        </div>
      )}

      {/* Messages */}
      {loadingMessages ? (
        <SkeletonLoader />
      ) : (
        <div className="mt-5 grid min-w-0 gap-3 sm:mt-8 sm:gap-4">
          {messages.length === 0 && account.gmail_connected ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-10 text-center sm:py-12">
              <Inbox
                size={28}
                className="mx-auto mb-3 text-slate-400"
              />

              <p className="text-sm font-medium text-slate-700">
                No messages found
              </p>

              <p className="mt-1 text-xs text-slate-500 sm:text-sm">
                Try adjusting your filters or load your unread inbox.
              </p>
            </div>
          ) : (
            messages.map(message => (
              <article
                key={message.id}
                className="min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white p-3.5 transition-shadow hover:shadow-sm sm:rounded-2xl sm:p-5"
              >
                {/* Email Content */}
                <div className="min-w-0">
                  <h2 className="break-words text-sm font-semibold leading-snug text-slate-900 sm:text-base">
                    {message.subject || '(No subject)'}
                  </h2>

                  <div className="mt-1.5 flex min-w-0 flex-col gap-0.5 text-xs text-slate-500 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2 sm:text-sm">
                    <span className="break-all font-medium text-slate-700">
                      {message.sender}
                    </span>

                    <span className="hidden sm:inline">·</span>

                    <span>{message.date}</span>
                  </div>

                  <p className="mt-2 break-words text-xs leading-relaxed text-slate-600 sm:mt-3 sm:text-sm">
                    {message.snippet}
                  </p>

                  {/* Prepared Message */}
                  {message.body && (
                    <details className="mt-3 border-t border-slate-100 pt-3 text-xs sm:text-sm">
                      <summary className="min-h-8 cursor-pointer font-medium text-indigo-700 hover:text-indigo-800">
                        Prepared message
                      </summary>

                      <p className="mt-2 whitespace-pre-wrap break-words leading-relaxed text-slate-600">
                        {message.body}
                      </p>
                    </details>
                  )}
                </div>

                {/* Email Actions */}
                <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 sm:mt-4 sm:pt-3">
                  <div className="flex min-w-0 items-center gap-1">
                    {/* Mark as Read */}
                    <button
                      type="button"
                      onClick={() => onMarkAsRead(message.id)}
                      title="Mark as read"
                      aria-label="Mark as read"
                      className={`${actionButton} text-slate-500 hover:text-indigo-600`}
                    >
                      <MailOpen size={18} />
                    </button>

                    {/* Mark as Unread */}
                    <button
                      type="button"
                      onClick={() => onMarkAsUnread(message.id)}
                      title="Mark as unread"
                      aria-label="Mark as unread"
                      className={`${actionButton} text-slate-500 hover:text-blue-600`}
                    >
                      <Mail size={18} />
                    </button>

                    {/* Archive */}
                    <button
                      type="button"
                      onClick={() => onArchive(message.id)}
                      disabled={archivingMessages.includes(message.id)}
                      title="Archive"
                      aria-label="Archive message"
                      className={`${actionButton} text-slate-500 hover:text-yellow-600`}
                    >
                      <Archive size={18} />
                    </button>

                    {/* Star */}
                    <button
                      type="button"
                      onClick={() => onStar(message)}
                      disabled={starringMessages.includes(message.id)}
                      title={message.starred ? 'Unstar' : 'Star'}
                      aria-label={
                        message.starred
                          ? 'Unstar message'
                          : 'Star message'
                      }
                      aria-pressed={message.starred}
                      className={`${actionButton} ${
                        message.starred
                          ? 'text-yellow-500'
                          : 'text-slate-500 hover:text-yellow-500'
                      }`}
                    >
                      <Star
                        size={18}
                        fill={
                          message.starred ? 'currentColor' : 'none'
                        }
                      />
                    </button>
                  </div>

                  {/* Delete */}
                  <button
                    type="button"
                    onClick={() => onDelete(message.id)}
                    disabled={deletingMessages.includes(message.id)}
                    title="Delete"
                    aria-label="Delete message"
                    className={`${actionButton} text-slate-500 hover:bg-red-50 hover:text-red-600`}
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </article>
            ))
          )}
        </div>
      )}

      {/* Pagination */}
      {nextPage && !loadingMessages && messages.length > 0 && (
        <div className="mt-5 flex justify-center sm:mt-8">
          <button
            type="button"
            onClick={() => onLoadMessages(nextPage)}
            disabled={busy || actionsDisabled}
            className={button}
          >
            Load more emails
          </button>
        </div>
      )}
    </section>
  )
}
