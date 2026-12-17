import { Inbox } from 'lucide-react'

type Account = {
  email: string
  gmail_connected: boolean
}

type GmailConnectionBarProps = {
  account: Account
  busy: boolean
  loadingMessages: boolean
  actionsDisabled: boolean
  onConnect: () => void
  onLoadMessages: (token?: string) => void
}

export default function GmailConnectionBar({
  account,
  busy,
  loadingMessages,
  actionsDisabled,
  onConnect,
  onLoadMessages,
}: GmailConnectionBarProps) {
  const buttonClass =
    'inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-700 active:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto'

  return (
    <div className="space-y-3 sm:mt-5">

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        {!account.gmail_connected ? (
          <button
            className={buttonClass}
            disabled={busy || loadingMessages}
            onClick={onConnect}
          >
            Connect Gmail
          </button>
        ) : (
          <button
            className={buttonClass}
            disabled={busy || loadingMessages || actionsDisabled}
            onClick={() => onLoadMessages()}
          >
            <Inbox className="mr-2" size={17} />
            Load unread inbox emails
          </button>
        )}
      </div>
    </div>
  )
}