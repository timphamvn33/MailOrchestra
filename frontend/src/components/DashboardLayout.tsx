import { useState } from 'react'
import { Bot, ChevronDown, Inbox, Sparkles } from 'lucide-react'
import { NavLink, Outlet } from 'react-router-dom'

type Account = {
  email: string
  gmail_connected: boolean
}

type DashboardLayoutProps = {
  account: Account
  busy: boolean
  onLogout: () => void | Promise<void>
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'
  }`

export default function DashboardLayout({ account, busy, onLogout }: DashboardLayoutProps) {
  const [agentsOpen, setAgentsOpen] = useState(true)

  return (
    <div className="min-h-screen w-full sm:flex">
      <aside className="border-b border-slate-200 bg-white px-4 py-5 sm:min-h-screen sm:w-60 sm:shrink-0 sm:border-r sm:border-b-0 sm:px-4 sm:py-8">
        <div className="mb-8 flex items-center gap-3 px-3">
          <div className="rounded-xl bg-indigo-600 p-2 text-white">
            <Sparkles size={21} aria-hidden="true" />
          </div>
          <span className="text-lg font-semibold">MailOrchestra</span>
        </div>

        <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
          Workspace
        </p>

        <nav aria-label="Main navigation" className="grid gap-1">
          <NavLink to="/messages" className={navLinkClass}>
            <Inbox size={18} aria-hidden="true" /> Messages
          </NavLink>

          <button
            type="button"
            aria-expanded={agentsOpen}
            aria-controls="agent-navigation"
            onClick={() => setAgentsOpen(open => !open)}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium text-slate-700 hover:bg-slate-100"
          >
            <Bot size={18} aria-hidden="true" />
            Agents
            <ChevronDown
              size={16}
              aria-hidden="true"
              className={`ml-auto transition-transform ${agentsOpen ? 'rotate-180' : ''}`}
            />
          </button>

          <ul id="agent-navigation" hidden={!agentsOpen} className="space-y-1 pl-4">
            <li>
              <NavLink to="/agents/classify-emails" className={navLinkClass}>
                Classify Emails
              </NavLink>
            </li>
          </ul>
        </nav>
      </aside>

      <main className="min-h-screen min-w-0 flex-1 px-4 py-8 sm:px-10 sm:py-10">
        <header className="mb-8 flex items-center justify-between gap-4">
          <p className="min-w-0 truncate text-sm text-slate-600">{account.email}</p>
          <button
            type="button"
            className="shrink-0 text-sm font-medium text-indigo-700 disabled:opacity-50"
            disabled={busy}
            onClick={() => void onLogout()}
          >
            Sign out
          </button>
        </header>

        <Outlet />
      </main>
    </div>
  )
}
