import { useEffect, useState } from 'react'
import { Inbox, Menu, Sparkles, X } from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import Logo from './Logo'
import ErrorBanner from './messages/ErrorBanner'
import GmailConnectionBar from './messages/GmailConnectionBar'
import MessageFilters from './messages/MessageFilters'
import PageHeader from './messages/PageHeader'

type Account = {
  email: string
  gmail_connected: boolean
}

type DashboardLayoutProps = {
  account: Account
  busy: boolean
  onLogout: () => void | Promise<void>
  // moved from MessagesPage
  error: string
  loadingMessages: boolean
  hasMessages: boolean
  actionsDisabled: boolean
  sort: 'latest' | 'oldest'
  startDate: string
  endDate: string
  onConnect: () => void
  onLoadMessages: (token?: string) => void
  onSortChange: (value: 'latest' | 'oldest') => void
  onStartDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
  onClearFilters: () => void
}


const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  `flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left text-sm font-medium ${
    isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-700 hover:bg-slate-100'
  }`

export default function DashboardLayout({
  account,
  busy,
  onLogout,
  error,
  loadingMessages,
  hasMessages,
  actionsDisabled,
  sort,
  startDate,
  endDate,
  onConnect,
  onLoadMessages,
  onSortChange,
  onStartDateChange,
  onEndDateChange,
  onClearFilters,
}: DashboardLayoutProps) {
  const navigate = useNavigate()
  const [mobileNavOpen, setMobileNavOpen] = useState(false)

  // Prevent background page scrolling when the drawer is open
  useEffect(() => {
    document.body.style.overflow = mobileNavOpen ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [mobileNavOpen])

  const closeMobileNav = () => setMobileNavOpen(false)

  const navItems = (
    <>
      <p className="mb-3 px-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
        Workspace
      </p>

      <nav aria-label="Main navigation" className="grid gap-1">
        <NavLink to="/messages" onClick={closeMobileNav} className={navLinkClass}>
          <Inbox size={18} aria-hidden="true" /> Messages
        </NavLink>
      </nav>
    </>
  )

  return (
    <div
      style={{ '--app-header-height': '4rem' } as React.CSSProperties}
      className="min-h-screen w-full xl:flex xl:items-start"
    >
      {/* Large Desktop (>= 1280px): Sticky full-height sidebar */}
      <aside className="hidden xl:sticky xl:top-0 xl:flex xl:h-screen xl:w-60 xl:shrink-0 xl:flex-col xl:overflow-y-auto xl:border-r xl:border-slate-200 xl:bg-white xl:px-4 xl:py-8">
        <div className="mb-8 flex items-center gap-3 px-3">
          <a onClick={() => navigate('/')} className="text-lg font-semibold cursor-pointer" aria-label="MailOrchestra home"><Logo /></a>
        </div>

        {navItems}
      </aside>

      {/* Mobile, iPad & Narrow Windows (< 1280px): Slide-over overlay drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 flex xl:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Workspace navigation"
        >
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
            onClick={closeMobileNav}
          />

          {/* Drawer panel */}
          <div className="relative z-10 flex w-72 max-w-[85vw] flex-col overflow-y-auto bg-white px-4 py-6 shadow-2xl">
            <div className="mb-6 flex items-center justify-between px-2">
              <div className="flex items-center gap-3">
                <div className="rounded-xl bg-indigo-600 p-2 text-white">
                  <Sparkles size={20} aria-hidden="true" />
                </div>
                <span className="text-lg font-semibold">MailOrchestra</span>
              </div>
              <button
                type="button"
                aria-label="Close navigation menu"
                onClick={closeMobileNav}
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
              >
                <X size={20} />
              </button>
            </div>

            {navItems}
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="min-h-screen min-w-0 flex-1 px-4 pb-8 sm:px-8 xl:px-10">
        {/* Sticky top header across ALL screen sizes */}
        <header className="sticky top-0 z-30 -mx-4 mb-6 flex h-16 items-center justify-between gap-4 border-b border-slate-200/80 bg-white/90 px-4 backdrop-blur-md sm:-mx-8 sm:px-8 xl:-mx-10 xl:mb-8 xl:px-10">
          <div className="flex min-w-0 items-center gap-3">
            {/* Hamburger trigger for mobile, iPad & narrow screens (< 1280px) */}
            <button
              type="button"
              aria-label="Open navigation menu"
              aria-expanded={mobileNavOpen}
              onClick={() => setMobileNavOpen(true)}
              className="shrink-0 rounded-lg border border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-100 xl:hidden"
            >
              <Menu size={20} />
            </button>

            {/* Brand mark when sidebar is collapsed (< 1280px) */}
            <div className="flex items-center gap-2 xl:hidden">
              <div className="rounded-lg bg-indigo-600 p-1.5 text-white">
                <Sparkles size={16} aria-hidden="true" />
              </div>
              <span className="font-semibold text-slate-900">MailOrchestra</span>
            </div>

            <p className="hidden min-w-0 truncate text-sm text-slate-600 sm:block">
              {account.email}
            </p>
          </div>

          <button
            type="button"
            className="shrink-0 text-sm font-medium text-indigo-700 hover:text-indigo-800 disabled:opacity-50"
            disabled={busy}
            onClick={() => void onLogout()}
          >
            Sign out
          </button>
        </header>


        <PageHeader />

        <ErrorBanner error={error} />

        <GmailConnectionBar
          account={account}
          busy={busy}
          loadingMessages={loadingMessages}
          actionsDisabled={actionsDisabled}
          onConnect={onConnect}
          onLoadMessages={onLoadMessages}
        />

        {account.gmail_connected && (hasMessages || loadingMessages) && (
          <MessageFilters
            sort={sort}
            startDate={startDate}
            endDate={endDate}
            disabled={actionsDisabled || loadingMessages}
            onSortChange={onSortChange}
            onStartDateChange={onStartDateChange}
            onEndDateChange={onEndDateChange}
            onClearFilters={onClearFilters}
          />
        )}

        <Outlet />
      
      </main>
    </div>
  )
}