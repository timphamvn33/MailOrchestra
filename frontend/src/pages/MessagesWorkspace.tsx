import ClassifyEmails from '../components/classifier/ClassifyEmails'
import MessagesPage from './MessagesPage'

type MessagesWorkspaceProps = React.ComponentProps<typeof MessagesPage>

export default function MessagesWorkspace(props: MessagesWorkspaceProps) {
  return (
    <div className="grid w-full min-w-0 grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(320px,36%)_minmax(0,1fr)] lg:gap-5">
      {/* Top on mobile/tablet, Left sticky & scrollable on desktop */}
      <aside className="w-full min-w-0 lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto lg:overscroll-contain lg:self-start lg:rounded-xl lg:border lg:border-slate-200 lg:bg-white">
        <div className="min-w-0 break-words rounded-xl border border-slate-200 bg-white p-3.5 sm:p-5 lg:rounded-none lg:border-0">
          <ClassifyEmails />
        </div>
      </aside>

      {/* Bottom on mobile/tablet, Right on desktop */}
      <main className="w-full min-w-0 rounded-xl border border-slate-200 bg-white p-3.5 sm:p-6 lg:p-8">
        <MessagesPage {...props} />
      </main>
    </div>
  )
}
