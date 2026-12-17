import type { FormEvent } from 'react'
import { Sparkles } from 'lucide-react'
import { agentCards, RobotIllustration } from '../LandingPage'

type LoginPageProps = {
  signup: boolean
  email: string
  password: string
  busy: boolean
  error: string
  onEmailChange: (value: string) => void
  onPasswordChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
  onToggleSignup: () => void
}

export default function LoginPage({
  signup,
  email,
  password,
  busy,
  error,
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onToggleSignup,
}: LoginPageProps) {
  const button = 'rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50'

  return (
    <section className="mt-14">
      <h1 className="text-3xl font-semibold tracking-tight">
        {signup ? 'Create your account.' : 'Welcome back.'}
      </h1>
      <p className="mt-3 text-slate-600">
        Use your MailOrchestra account to sign in. You can connect Gmail separately through Google afterward.
      </p>

      {error && (
        <p role="alert" className="mt-5 rounded-lg bg-red-50 p-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-start xl:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
        <form onSubmit={onSubmit} className="grid w-full max-w-sm gap-4 rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="text-xl font-semibold">{signup ? 'Create account' : 'Sign in'}</h2>

          <label className="grid gap-1 text-sm">
            Email
            <input
              className="rounded border border-slate-300 p-2"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={event => onEmailChange(event.target.value)}
            />
          </label>

          <label className="grid gap-1 text-sm">
            MailOrchestra password
            <input
              className="rounded border border-slate-300 p-2"
              type="password"
              autoComplete={signup ? 'new-password' : 'current-password'}
              minLength={8}
              maxLength={128}
              required
              value={password}
              onChange={event => onPasswordChange(event.target.value)}
            />
          </label>

          <button className={button} disabled={busy}>
            {signup ? 'Create account' : 'Sign in'}
          </button>

          <button type="button" className="text-left text-sm text-indigo-700" onClick={onToggleSignup}>
            {signup ? 'Already have an account? Sign in' : 'New here? Create an account'}
          </button>
        </form>

        <aside aria-labelledby="about-mailorchestra" className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-800 p-6 text-white shadow-xl shadow-indigo-950/10 sm:p-10">
          <div aria-hidden="true" className="pointer-events-none absolute -right-20 -top-20 h-56 w-56 rounded-full bg-indigo-400/20 blur-3xl" />
          <div aria-hidden="true" className="pointer-events-none absolute -bottom-24 -left-16 h-56 w-56 rounded-full bg-cyan-300/10 blur-3xl" />

          <div className="relative">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl border border-white/20 bg-white/10 p-3 text-indigo-100">
                <Sparkles size={24} aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-indigo-200">Meet</p>
                <p className="text-lg font-semibold">MailOrchestra</p>
              </div>
            </div>

            <div className="mt-5 grid items-center gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,13rem)]">
              <div>
                <h2 id="about-mailorchestra" className="max-w-md text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">
                  Your life, organized by AI.
                </h2>
                <p className="mt-4 max-w-md text-sm leading-6 text-indigo-100">
                  Our vision is a personal AI assistant that helps manage emails, track bills, organize appointments, and get things done in one place.
                </p>
                <p className="mt-4 inline-flex rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-medium text-indigo-100">
                  AI agents are in development
                </p>
              </div>
              <div className="mx-auto w-full max-w-[13rem]"><RobotIllustration /></div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-5">
              {agentCards.map(agent => (
                <div key={agent.title} className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <agent.icon size={19} className="text-cyan-200" aria-hidden="true" />
                  <p className="mt-2 text-xs font-medium leading-4 text-indigo-50">{agent.title}</p>
                </div>
              ))}
            </div>

            <div className="mt-6 grid gap-3 border-t border-white/15 pt-6 text-sm text-indigo-100 sm:grid-cols-3">
              <p>Smarter email management</p>
              <p>Bills and appointments, in view</p>
              <p>AI assistance when you need it</p>
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}
