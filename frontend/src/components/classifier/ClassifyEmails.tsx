import {
  Bot,
  CheckCircle2,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { EmailClassifierWelcome } from './ClassifyEmailsWelcome'
import { getCategoryColor } from './ClassifyEmailsCategoryColors'

interface ClassifiedEmail {
  id: string | number
  subject: string
  sender: string
  category: string
}

type ClassifyEvent =
  | { type: 'start'; total: number }
  | {
      type: 'progress'
      done: number
      total: number
      result: ClassifiedEmail | null
    }
  | { type: 'done'; filter: string; count: number; failed: number }
  | { type: 'error'; detail: string }

async function streamClassification(
  prompt: string,
  onEvent: (event: ClassifyEvent) => void
): Promise<void> {
  const response = await fetch('/api/classify/stream', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  })

  if (response.status === 401) {
    throw new Error('Session expired. Please sign in again.')
  }

  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)

    const detail =
      typeof body === 'object' &&
      body !== null &&
      'detail' in body &&
      typeof body.detail === 'string'
        ? body.detail
        : `Request failed (${response.status})`

    throw new Error(detail)
  }

  if (!response.body) {
    throw new Error('Streaming is not supported by this browser.')
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  for (;;) {
    const { done, value } = await reader.read()

    if (done) break

    buffer += decoder.decode(value, { stream: true })

    const lines = buffer.split('\n')
    buffer = lines.pop() ?? ''

    for (const line of lines) {
      if (line.trim()) {
        onEvent(JSON.parse(line) as ClassifyEvent)
      }
    }
  }

  if (buffer.trim()) {
    onEvent(JSON.parse(buffer) as ClassifyEvent)
  }
}

export default function ClassifyEmails() {
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<ClassifiedEmail[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [error, setError] = useState('')
  const [failedCount, setFailedCount] = useState(0)

  const [progress, setProgress] = useState<{
    done: number
    total: number
  } | null>(null)

  const [isSubmitting, setIsSubmitting] = useState(false)

  const endRef = useRef<HTMLDivElement>(null)

  // Keep the newest result in view inside the scrollable conversation area
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' })
  }, [results.length, hasSearched, error])

  const handleSend = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? prompt).trim()

    if (!text || loading) return

    setLoading(true)
    setError('')
    setFailedCount(0)
    setHasSearched(false)
    setResults([])
    setProgress(null)

    try {
      await streamClassification(text, event => {
        if (event.type === 'start') {
          setProgress({
            done: 0,
            total: event.total,
          })
        } else if (event.type === 'progress') {
          setProgress({
            done: event.done,
            total: event.total,
          })

          const result = event.result

          if (result) {
            setResults(current => [...current, result])
          }
        } else if (event.type === 'done') {
          setFailedCount(event.failed)
          setHasSearched(true)
        } else {
          throw new Error(event.detail)
        }
      })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not connect to the classification API.'
      )
    } finally {
      setLoading(false)
      setProgress(null)
    }
  }

  // Used by the welcome suggestions. Previously this was an empty stub.
  const handleSubmit = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? prompt).trim()

    if (!text || isSubmitting) return

    setIsSubmitting(true)

    try {
      await handleSend(text)
    } finally {
      setIsSubmitting(false)
    }
  }

  const progressPercent =
    progress && progress.total > 0
      ? Math.round((progress.done / progress.total) * 100)
      : 0

  return (
    <section
      className="flex h-full min-h-0 w-full min-w-0 flex-col gap-2.5 p-3 sm:gap-3 sm:p-4"
      aria-labelledby="classification-title"
    >
      {/* Classifier Header (fixed) */}
      <div className="flex shrink-0 min-w-0 items-center gap-2.5">
        <div className="shrink-0 rounded-xl bg-indigo-100 p-2 text-indigo-700">
          <Bot size={20} aria-hidden="true" />
        </div>

        <div className="min-w-0">
          <h1
            id="classification-title"
            className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-lg"
          >
            Classify Emails
          </h1>
          <p className="line-clamp-2 text-xs text-slate-600">
            Your AI email assistant for organizing your inbox.
          </p>
        </div>
      </div>

      {/* Classification Assistant: fills the remaining height */}
      <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Assistant Header (fixed) */}
        <div className="shrink-0 border-b border-slate-200 px-3 py-2.5 sm:px-4 sm:py-3">
          <h2 className="text-xs font-semibold text-slate-900 sm:text-sm">
            Email classification assistant
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Intent, topic, urgency, billing, and potential scams.
          </p>
        </div>

        {/* Assistant Conversation: the ONLY scrollable part */}
        <div className="min-h-0 min-w-0 flex-1 space-y-2.5 overflow-y-auto overscroll-contain bg-slate-50 p-2.5 sm:space-y-3 sm:p-4">
          {/* Welcome Message */}
          <div className="flex min-w-0 items-start gap-2">
            <div className="hidden shrink-0 rounded-lg bg-indigo-100 p-1.5 text-indigo-700 sm:block">
              <Sparkles size={15} aria-hidden="true" />
            </div>

            <div className="min-w-0 flex-1">
              <EmailClassifierWelcome
                suggestions={[
                  'Find urgent emails from today',
                  'Check for suspicious billing emails',
                ]}
                setPrompt={setPrompt}
                onSubmit={handleSubmit}
                isSubmitting={isSubmitting}
              />
            </div>
          </div>

          {/* Error */}
          {error && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700"
            >
              {error}
            </div>
          )}

          {/* Failed Emails */}
          {hasSearched && failedCount > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {failedCount} email{failedCount === 1 ? '' : 's'} could not be classified.
            </div>
          )}

          {/* Empty Results */}
          {hasSearched && !error && results.length === 0 && (
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">
              No matching emails found.
            </div>
          )}

          {/* Progress */}
          {loading && (
            <div className="rounded-lg border border-slate-200 bg-white px-3 py-2">
              {progress ? (
                <>
                  <div className="flex items-center justify-between text-xs text-slate-600">
                    <span>Classifying emails...</span>
                    <span className="tabular-nums">
                      {progress.done}/{progress.total}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                    <div
                      className="h-full rounded-full bg-indigo-600 transition-[width] duration-200"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </>
              ) : (
                <p className="flex items-center gap-1.5 text-xs text-slate-600">
                  <Loader2 size={13} className="animate-spin" aria-hidden="true" />
                  Fetching unread emails...
                </p>
              )}
            </div>
          )}

          {/* Results */}
          {results.length > 0 && (
            <ul className="space-y-1.5">
              {results.map(email => (
                <li
                  key={email.id}
                  className="min-w-0 rounded-lg border border-slate-200 bg-white px-3 py-2"
                >
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <p className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-900 sm:text-sm">
                      {email.subject}
                    </p>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold sm:text-xs ${getCategoryColor(
                        email.category
                      )}`}
                    >
                      {email.category}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {email.sender}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <div ref={endRef} />
        </div>

        {/* Prompt Input (pinned to the bottom) */}
        <div className="shrink-0 min-w-0 border-t border-slate-200 bg-white p-2.5 sm:p-4">
          <label
            htmlFor="classification-prompt"
            className="text-xs font-semibold text-slate-700"
          >
            Your prompt
          </label>

          <textarea
            id="classification-prompt"
            value={prompt}
            onChange={event => setPrompt(event.target.value)}
            placeholder="Describe how to classify..."
            rows={2}
            disabled={loading}
            className="mt-1.5 block min-h-16 w-full min-w-0 resize-y rounded-xl border border-slate-300 bg-white p-2.5 text-xs leading-relaxed text-slate-900 outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100 disabled:cursor-not-allowed disabled:bg-slate-50 sm:text-sm"
          />

          {/* Footer Actions: stack vertically inside narrow sidebar until xl */}
          <div className="mt-2.5 flex min-w-0 flex-col gap-2 xl:flex-row xl:items-center xl:justify-between">
            <p className="flex items-start gap-1.5 text-[11px] leading-snug text-emerald-600 sm:text-xs">
              <CheckCircle2
                size={14}
                className="mt-0.5 shrink-0"
                aria-hidden="true"
              />
              <span>Connected to Gemini classifier.</span>
            </p>

            <button
              type="button"
              onClick={() => void handleSend()}
              disabled={!prompt.trim() || loading}
              className="inline-flex min-h-9 w-full shrink-0 items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-indigo-700 active:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50 xl:w-auto sm:text-sm"
            >
              {loading ? (
                <>
                  <Loader2 size={15} className="animate-spin" aria-hidden="true" />
                  Classifying...
                </>
              ) : (
                <>
                  <Send size={15} aria-hidden="true" />
                  Send prompt
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}