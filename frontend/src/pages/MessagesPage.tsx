import { useState } from 'react'
import {
  Archive,
  ChevronDown,
  ChevronUp,
  Inbox,
  Loader2,
  Mail,
  MailOpen,
  Star,
  Trash2,
} from 'lucide-react'
import PageHeader from '../components/messages/PageHeader'
import ErrorBanner from '../components/messages/ErrorBanner'
import GmailConnectionBar from '../components/messages/GmailConnectionBar'
import MessageFilters from '../components/messages/MessageFilters'
import PaginationNav, { type PaginationNavProps } from '../components/messages/PaginationNav'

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
  body?: string
  starred: boolean
}

type MessagesPageProps = {
  account: Account
  loadingMessages: boolean
  messages: Email[]
  selectedEmail?: Email | null
  loadingDetail?: boolean
  detailError?: string
  onSelectEmail?: (messageId: string) => void
  onCloseEmailDetail?: () => void
  nextPage: string | null
  pagination?: PaginationNavProps
  error: string
  starringMessages: string[]
  deletingMessages: string[]
  archivingMessages: string[]
  onMarkAsRead: (id: string) => void
  onMarkAsUnread: (id: string) => void
  onArchive: (id: string) => void
  onStar: (message: Email) => void
  onDelete: (id: string) => void
}

function SkeletonLoader() {
  return (
    <div className="mt-5 grid gap-3 sm:mt-6 sm:gap-4" aria-busy="true" aria-label="Loading emails">
      {[...Array(4)].map((_, index) => (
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
  // busy,
  loadingMessages,
  messages,
  selectedEmail = null,
  loadingDetail = false,
  detailError = '',
  onSelectEmail,
  onCloseEmailDetail,
  pagination,
  error,
  starringMessages,
  deletingMessages,
  archivingMessages,
  onMarkAsRead,
  onMarkAsUnread,
  onArchive,
  onStar,
  onDelete,
}: MessagesPageProps) {
  const [pendingPage, setPendingPage] = useState<number | null>(null)

  const actionButton =
    'flex h-10 w-10 shrink-0 items-center justify-center rounded-lg transition-colors hover:bg-slate-100 active:bg-slate-200 disabled:cursor-not-allowed disabled:opacity-40'

  // const actionsDisabled = archivingMessages.length > 0

  const handlePageChange = (page: number) => {
    setPendingPage(page)
    pagination?.onPageChange(page)
  }

  return (
    <section className="min-w-0 w-full">
      {/* Sticky controls: Header, Error, Gmail Connection, Filters, and Pagination */}
      <div className="sticky top-16 lg:z-20 lg:-mx-6 lg:border-b lg:border-slate-200 lg:bg-white/95 lg:px-6 lg:pb-4 lg:pt-2 lg:backdrop-blur-xs xl:-mx-8 xl:px-8">

        <ErrorBanner error={error} />

        {pagination && (
          <PaginationNav
            {...pagination}
            loadingPage={loadingMessages ? pendingPage : null}
            onPageChange={handlePageChange}
          />
        )}
      </div>

      {/* Scrollable email list */}
      {loadingMessages ? (
        <SkeletonLoader />
      ) : (
        <div className="mt-5 grid min-w-0 gap-3 sm:mt-6 sm:gap-4">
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
            messages.map(message => {
              const isSelected = selectedEmail?.id === message.id
              const detailSource = isSelected ? selectedEmail : null

              return (
                <article
                  key={message.id}
                  className={`min-w-0 overflow-hidden rounded-xl border bg-white p-3.5 transition-all sm:rounded-2xl sm:p-5 ${
                    isSelected
                      ? 'border-indigo-300 shadow-sm ring-1 ring-indigo-100'
                      : 'border-slate-200 hover:shadow-sm'
                  }`}
                >
                  {/* Clickable Email Summary */}
                  <div
                    role="button"
                    tabIndex={0}
                    aria-expanded={isSelected}
                    onClick={() => onSelectEmail?.(message.id)}
                    onKeyDown={event => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        onSelectEmail?.(message.id)
                      }
                    }}
                    className="min-w-0 cursor-pointer select-none outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-indigo-400"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="break-words text-sm font-semibold leading-snug text-slate-900 sm:text-base">
                        {message.subject || '(No subject)'}
                      </h2>

                      <span className="mt-0.5 shrink-0 text-slate-400">
                        {isSelected ? (
                          <ChevronUp size={18} />
                        ) : (
                          <ChevronDown size={18} />
                        )}
                      </span>
                    </div>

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
                  </div>

                  {/* Email Detail — Only loaded and displayed when clicked */}
                  {isSelected && (
                    <div className="mt-3 border-t border-slate-100 pt-3 text-xs sm:text-sm">
                      {loadingDetail && !detailSource?.body ? (
                        <div className="flex items-center gap-2 py-2 text-slate-500">
                          <Loader2 size={16} className="animate-spin text-indigo-600" />
                          <span>Loading email detail...</span>
                        </div>
                      ) : detailError ? (
                        <p role="alert" className="rounded-lg bg-red-50 p-2.5 text-red-700">
                          {detailError}
                        </p>
                      ) : (
                        <>
                          <div className="mb-2 flex items-center justify-between gap-2">
                            <span className="font-medium text-indigo-700">
                              Email detail
                            </span>

                            {onCloseEmailDetail && (
                              <button
                                type="button"
                                onClick={onCloseEmailDetail}
                                className="text-xs font-medium text-slate-500 hover:text-slate-700"
                              >
                                Close
                              </button>
                            )}
                          </div>

                          <p className="whitespace-pre-wrap break-words leading-relaxed text-slate-700">
                            {detailSource?.body || message.snippet || '(No body content)'}
                          </p>
                        </>
                      )}
                    </div>
                  )}

                  {/* Email Actions */}
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2.5 sm:mt-4 sm:pt-3">
                    <div className="flex min-w-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onMarkAsRead(message.id)}
                        title="Mark as read"
                        aria-label="Mark as read"
                        className={`${actionButton} text-slate-500 hover:text-indigo-600`}
                      >
                        <MailOpen size={18} />
                      </button>

                      <button
                        type="button"
                        onClick={() => onMarkAsUnread(message.id)}
                        title="Mark as unread"
                        aria-label="Mark as unread"
                        className={`${actionButton} text-slate-500 hover:text-blue-600`}
                      >
                        <Mail size={18} />
                      </button>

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
              )
            })
          )}
        </div>
      )}
    </section>
  )
}