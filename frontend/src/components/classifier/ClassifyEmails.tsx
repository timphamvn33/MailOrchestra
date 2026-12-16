
import {
  Bot,
  CheckCircle2,
  Loader2,
  Send,
  Sparkles,
} from 'lucide-react'
import { useState } from 'react'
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

  const handleSubmit = async (overridePrompt?: string) => {
    const text = (overridePrompt ?? prompt).trim()

    if (!text || isSubmitting) return

    setIsSubmitting(true)

    try {
      // Send `text` to your backend endpoint
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleSend = async () => {
    if (!prompt.trim() || loading) return

    setLoading(true)
    setError('')
    setFailedCount(0)
    setHasSearched(false)
    setResults([])
    setProgress(null)

    try {
      await streamClassification(prompt, event => {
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

    return (
    <section
      className="flex w-full min-w-0 flex-col gap-2.5 sm:gap-3"
      aria-labelledby="classification-title"
    >
      {/* Classifier Header (Compact) */}
      <div className="flex min-w-0 items-center gap-2.5">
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

      {/* Classification Assistant */}
      <div className="w-full min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
        {/* Assistant Header */}
        <div className="border-b border-slate-200 px-3 py-2.5 sm:px-4 sm:py-3">
          <h2 className="text-xs font-semibold text-slate-900 sm:text-sm">
            Email classification assistant
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Intent, topic, urgency, billing, and potential scams.
          </p>
        </div>

        {/* Assistant Conversation */}
        <div className="min-h-0 min-w-0 space-y-2.5 bg-slate-50 p-2.5 sm:space-y-3 sm:p-4">
          {/* Welcome Message (Hide Sparkles icon on narrow screens to save horizontal width) */}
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

          {/* ... keep your Error, Failed Emails, Empty Results, Progress, and Results blocks ... */}
        </div>

        {/* Prompt Input */}
        <div className="min-w-0 border-t border-slate-200 p-2.5 sm:p-4">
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

          {/* Footer Actions: Stack vertically inside narrow sidebar until xl */}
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
              onClick={handleSend}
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