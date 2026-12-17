import ClassifyEmails from '../components/classifier/ClassifyEmails'
import MessagesPage from './MessagesPage'
import { type PaginationNavProps } from '../components/messages/PaginationNav'

type MessagesPageProps = React.ComponentProps<typeof MessagesPage>

export type PaginationProps = PaginationNavProps

type MessagesWorkspaceProps = MessagesPageProps & PaginationProps

export default function MessagesWorkspace(props: MessagesWorkspaceProps) {
  const {
    currentPage,
    totalKnownPages,
    hasNextPage,
    loadingMessages,
    onPageChange,
    ...messagesPageProps
  } = props

  const pagination: PaginationNavProps = {
    currentPage,
    totalKnownPages,
    hasNextPage,
    loadingMessages,
    onPageChange,
  }

  return (
  <div className="grid w-full min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(320px,36%)_minmax(0,1fr)] lg:gap-5">
    {/* Sticky classifier panel on desktop */}
    <aside className="w-full min-w-0 lg:sticky lg:top-16 lg:h-[calc(100dvh-5rem)] lg:self-start lg:overflow-hidden lg:rounded-xl lg:border lg:border-slate-200 lg:bg-white">
      <ClassifyEmails />
    </aside>

    <main className="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 lg:p-8">
      <MessagesPage {...messagesPageProps} loadingMessages={loadingMessages} pagination={pagination} />
    </main>
  </div>
)
}