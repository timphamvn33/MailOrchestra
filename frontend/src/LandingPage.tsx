import {
  ArrowRight, BarChart3, CalendarDays, Check, ChevronRight,
  FilePenLine, Inbox, Mail, MessageCircleQuestion, Play, ReceiptText, ShieldCheck, Sparkles,
} from 'lucide-react'
import Logo from './components/Logo'
import { Link } from 'react-router-dom'

type LandingPageProps = {
  onSignIn: () => void
  onGetStarted: () => void
}

export const agentCards = [
  { title: 'Email Analysis', description: 'Make sense of your inbox with categories and insights.', icon: Mail, color: 'bg-blue-100 text-blue-600',href: '/messages', },
  { title: 'Bills', description: 'Keep an eye on due dates and payment information.', icon: ReceiptText, color: 'bg-emerald-100 text-emerald-600' },
  { title: 'Appointments', description: 'Bring important dates and commitments into focus.', icon: CalendarDays, color: 'bg-violet-100 text-violet-600' },
  { title: 'Helper Sender', description: 'Prepare thoughtful replies for your review.', icon: FilePenLine, color: 'bg-orange-100 text-orange-600' },
  { title: 'Q/A Assistant', description: 'Ask questions and find what you need in your inbox.', icon: MessageCircleQuestion, color: 'bg-cyan-100 text-cyan-700' },
]

const questions = [
  { question: 'What can I do with MailOrchestra today?', answer: 'Connect Gmail to view unread inbox messages, keep them unread, and organize them with actions like starring, archiving, and moving messages to Trash.' },
  { question: 'Are the AI agents available now?', answer: 'The AI agents and dashboard shown here are planned features. The dashboard below is an illustrative concept, not live account data.' },
  { question: 'Will MailOrchestra send email for me automatically?', answer: 'No. The planned drafting assistant is intended to keep you in control, with review and explicit approval before sending.' },
]

const primaryButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-indigo-200 transition-colors hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'
const secondaryButton = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-indigo-300 bg-white px-6 py-3 text-sm font-semibold text-indigo-700 transition-colors hover:bg-indigo-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'

export function RobotIllustration() {
  return (
    <div aria-hidden="true" className="relative mx-auto flex aspect-square w-full max-w-[410px] items-center justify-center">
      <div className="absolute inset-[8%] rounded-full bg-gradient-to-br from-indigo-200 via-violet-100 to-cyan-100" />
      <div className="absolute inset-[2%] rounded-full border border-indigo-100" />
      <div className="absolute left-[3%] top-[23%] rounded-2xl bg-white p-3 text-indigo-500 shadow-lg shadow-indigo-200/60"><Mail size={24} /></div>
      <div className="absolute right-[3%] top-[23%] rounded-2xl bg-white p-3 text-violet-500 shadow-lg shadow-indigo-200/60"><CalendarDays size={24} /></div>
      <div className="absolute bottom-[18%] right-[4%] rounded-2xl bg-white p-3 text-sky-500 shadow-lg shadow-indigo-200/60"><BarChart3 size={24} /></div>
      <svg viewBox="0 0 320 320" className="relative h-[80%] w-[80%] drop-shadow-xl">
        <defs>
          <linearGradient id="robot-shell" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#ffffff" /><stop offset="1" stopColor="#c7d2fe" />
          </linearGradient>
          <linearGradient id="robot-mail" x1="0" x2="1" y1="0" y2="1">
            <stop stopColor="#38bdf8" /><stop offset="1" stopColor="#6366f1" />
          </linearGradient>
        </defs>
        <path d="M160 53V35" stroke="#6366f1" strokeWidth="7" strokeLinecap="round" />
        <circle cx="160" cy="28" r="9" fill="#818cf8" />
        <rect x="68" y="58" width="184" height="153" rx="66" fill="url(#robot-shell)" />
        <rect x="85" y="75" width="150" height="115" rx="48" fill="#1e1b4b" />
        <path d="M112 125c0-12 17-12 17 0M191 125c0-12 17-12 17 0" fill="none" stroke="#67e8f9" strokeWidth="7" strokeLinecap="round" />
        <path d="M146 151c8 9 20 9 28 0" fill="none" stroke="#67e8f9" strokeWidth="7" strokeLinecap="round" />
        <rect x="54" y="112" width="23" height="48" rx="11" fill="#a5b4fc" />
        <rect x="243" y="112" width="23" height="48" rx="11" fill="#a5b4fc" />
        <path d="M105 206c8-18 25-27 55-27s47 9 55 27l16 53c3 13-7 24-20 24H109c-13 0-23-11-20-24z" fill="url(#robot-shell)" />
        <rect x="103" y="209" width="114" height="69" rx="12" fill="url(#robot-mail)" />
        <path d="m108 219 52 35 52-35" fill="none" stroke="white" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="99" cy="244" r="14" fill="#e0e7ff" /><circle cx="221" cy="244" r="14" fill="#e0e7ff" />
      </svg>
    </div>
  )
}

function DashboardPreview() {
  return (
    <div className="overflow-hidden rounded-3xl border border-indigo-100 bg-white shadow-xl shadow-indigo-100/70">
      <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
        <div className="flex items-center gap-1.5" aria-hidden="true"><span className="h-2.5 w-2.5 rounded-full bg-rose-300" /><span className="h-2.5 w-2.5 rounded-full bg-amber-300" /><span className="h-2.5 w-2.5 rounded-full bg-emerald-300" /></div>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-medium text-indigo-700">Illustrative concept</span>
      </div>
      <div className="p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><p className="text-xs font-semibold uppercase tracking-wider text-indigo-500">Your workspace</p><h3 className="mt-1 text-xl font-bold text-slate-900">A clearer view of your day</h3></div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">Gmail connection</span>
        </div>
        <div className="mt-6 grid grid-cols-2 gap-3">
          {[
            { label: 'Unread emails', value: '12', icon: Inbox, color: 'text-blue-600 bg-blue-50' },
            { label: 'Potential scams', value: '2', icon: ShieldCheck, color: 'text-rose-600 bg-rose-50' },
            { label: 'Upcoming bills', value: '1', icon: ReceiptText, color: 'text-emerald-600 bg-emerald-50' },
            { label: 'Appointments', value: '1', icon: CalendarDays, color: 'text-violet-600 bg-violet-50' },
          ].map(item => (
            <div key={item.label} className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3 sm:p-4">
              <item.icon size={18} className={`rounded-md ${item.color}`} aria-hidden="true" />
              <p className="mt-2 text-xl font-bold text-slate-900">{item.value}</p>
              <p className="mt-1 text-xs text-slate-600">{item.label}</p>
            </div>
          ))}
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl border border-slate-100 p-4">
            <p className="text-sm font-semibold text-slate-800">Email overview</p>
            <div aria-hidden="true" className="mt-5 flex h-20 items-end gap-3">
              {[45, 70, 55, 85, 65, 95, 72].map((height, index) => <span key={index} className="flex-1 rounded-t-md bg-gradient-to-t from-indigo-500 to-blue-400" style={{ height: `${height}%` }} />)}
            </div>
          </div>
          <div className="rounded-2xl bg-indigo-50 p-4">
            <p className="text-sm font-semibold text-slate-800">Try asking...</p>
            <p className="mt-3 rounded-lg bg-white px-3 py-2 text-xs text-slate-600">What needs my attention?</p>
            <p className="mt-2 rounded-lg bg-white px-3 py-2 text-xs text-slate-600">Show my upcoming appointments</p>
          </div>
        </div>
        <p className="mt-4 text-xs leading-5 text-slate-500">Sample data. Scam detection, bills, appointments, analytics, and Q/A are planned features.</p>
      </div>
    </div>
  )
}

function LandingPage({ onSignIn, onGetStarted }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-white text-slate-900">
      <header className="border-b border-slate-100 bg-white">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-5 gap-y-3 px-5 py-4 sm:px-8">
          <a href="#top" aria-label="MailOrchestra home"><Logo /></a>
          <button type="button" onClick={onSignIn} className={`${primaryButton} order-2 px-5 py-2 sm:order-last`}>Sign In <ArrowRight size={16} aria-hidden="true" /></button>
          <nav aria-label="Landing page navigation" className="order-last flex w-full flex-wrap gap-x-5 gap-y-2 text-sm font-medium text-slate-600 sm:order-none sm:w-auto sm:justify-center">
            <a className="hover:text-indigo-600" href="#features">Features</a>
            <a className="hover:text-indigo-600" href="#how-it-works">How It Works</a>
            <a className="hover:text-indigo-600" href="#benefits">Benefits</a>
            <a className="hover:text-indigo-600" href="#faq">FAQ</a>
          </nav>
        </div>
      </header>
      <main id="top">
        <section className="overflow-hidden bg-gradient-to-br from-slate-50 via-indigo-50/70 to-white">
          <div className="mx-auto grid max-w-7xl items-center gap-6 px-5 py-14 sm:px-8 sm:py-20 lg:grid-cols-2 lg:gap-12">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-indigo-600"><Sparkles size={14} aria-hidden="true" /> Your inbox, in harmony</p>
              <h1 className="mt-6 text-4xl font-bold leading-[1.08] tracking-tight text-slate-900 sm:text-5xl xl:text-6xl">Meet <span className="text-indigo-600">MailOrchestra.</span><br />Make room for what matters.</h1>
              <p className="mt-5 text-lg font-semibold text-indigo-600">Analyze. Organize. Take action.</p>
              <p className="mt-4 max-w-xl text-base leading-7 text-slate-600 sm:text-lg">A calmer home for your inbox today, with AI-powered help for emails, bills, and appointments on the way.</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button type="button" onClick={onGetStarted} className={primaryButton}>Get Started <ArrowRight size={17} aria-hidden="true" /></button>
                <a href="#dashboard-preview" className={secondaryButton}><Play size={16} aria-hidden="true" /> Watch Demo <span className="text-xs font-normal">(preview)</span></a>
              </div>
            </div>
            <RobotIllustration />
          </div>
        </section>

        <section id="features" className="scroll-mt-6 px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-7xl">
            <div className="mx-auto max-w-2xl text-center">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">The vision</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Meet your AI agents</h2>
              <p className="mt-4 leading-7 text-slate-600">Five planned assistants, designed to work together and simplify the everyday.</p>
              <p className="mt-2 text-sm font-medium text-indigo-700">AI agents are coming soon.</p>
            </div>
            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
              {agentCards.map(agent => {
                const cardClasses = 'block rounded-2xl border border-indigo-100 bg-white p-5 shadow-sm transition-shadow hover:shadow-lg hover:shadow-indigo-100/70'

                const content = (
                  <>
                    <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${agent.color}`}>
                      <agent.icon size={22} aria-hidden="true" />
                    </div>
                    <h3 className="mt-5 font-semibold">{agent.title}</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">{agent.description}</p>
                  </>
                )

                return agent.href ? (
                  <Link
                    key={agent.title}
                    to={agent.href}
                    className={`${cardClasses} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600`}
                  >
                    {content}
                  </Link>
                ) : (
                  <article key={agent.title} className={cardClasses}>
                    {content}
                  </article>
                )
              })}
            </div>
          </div>
        </section>

        <section id="how-it-works" className="scroll-mt-6 bg-slate-50 px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto grid max-w-7xl items-center gap-12 lg:grid-cols-2">
            <div id="dashboard-preview" className="scroll-mt-6"><DashboardPreview /></div>
            <div id="benefits" className="scroll-mt-6">
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">A little more breathing room</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Get things done with ease.</h2>
              <p className="mt-4 leading-7 text-slate-600">Start with a simpler way to manage unread mail. Our vision is to bring more of your daily details together as the assistants are built.</p>
              <ul className="mt-7 space-y-4 text-sm text-slate-700 sm:text-base">
                {['Review unread Gmail in one place', 'Star, archive, or move messages to Trash', 'Keep messages unread until you decide', 'Make space for your bills and appointments in the future'].map(item => (
                  <li key={item} className="flex items-start gap-3"><span className="mt-0.5 rounded-full bg-indigo-100 p-1 text-indigo-600"><Check size={14} aria-hidden="true" /></span>{item}</li>
                ))}
              </ul>
              <p className="mt-8 font-semibold text-indigo-600">Smart tools. A more organized you.</p>
            </div>
          </div>
        </section>

        <section id="faq" className="scroll-mt-6 px-5 py-16 sm:px-8 sm:py-24">
          <div className="mx-auto max-w-3xl">
            <div className="text-center"><p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-600">Good to know</p><h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Frequently asked questions</h2></div>
            <div className="mt-9 space-y-3">
              {questions.map(item => (
                <details key={item.question} className="group rounded-2xl border border-slate-200 bg-white p-5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-slate-800">{item.question}<ChevronRight size={18} className="shrink-0 text-indigo-500 transition-transform group-open:rotate-90" aria-hidden="true" /></summary>
                  <p className="mt-3 text-sm leading-6 text-slate-600">{item.answer}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="px-5 pb-16 sm:px-8 sm:pb-24">
          <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 overflow-hidden rounded-3xl bg-gradient-to-r from-indigo-100 via-violet-100 to-sky-100 p-8 sm:p-12 md:flex-row md:items-center">
            <div><h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Ready for a calmer inbox?</h2><p className="mt-3 text-slate-600">Get started with MailOrchestra today.</p></div>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={onGetStarted} className={primaryButton}>Let's Start <ArrowRight size={17} aria-hidden="true" /></button>
              <button type="button" onClick={onSignIn} className={secondaryButton}>Sign In</button>
            </div>
          </div>
        </section>
      </main>
      <footer className="border-t border-slate-100 px-5 py-8 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6">
          <Logo />
          <nav aria-label="Footer navigation" className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-slate-600">
            <a href="#features" className="hover:text-indigo-600">Features</a>
            <a href="#how-it-works" className="hover:text-indigo-600">How It Works</a>
            <span>Privacy (coming soon)</span>
            <span>Terms (coming soon)</span>
            <a href="#faq" className="hover:text-indigo-600">FAQ</a>
          </nav>
          <p className="text-xs text-slate-500">&copy; {new Date().getFullYear()} MailOrchestra</p>
        </div>
      </footer>
    </div>
  )
}

export default LandingPage
