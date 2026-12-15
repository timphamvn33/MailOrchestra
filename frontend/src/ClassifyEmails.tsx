import { Bot, CheckCircle2, Loader2, Send, Sparkles } from 'lucide-react'
import { useState } from 'react'

const suggestions = [
  'Find urgent emails that need my attention',
  'Show me billing and payment emails',
  'Identify potentially suspicious emails',
]

const categoryColors: Record<string, string> = {
  urgent: 'bg-red-100 text-red-700 border-red-200',
  scam: 'bg-amber-100 text-amber-800 border-amber-200',
  billing: 'bg-emerald-100 text-emerald-700 border-emerald-200',
  appointment: 'bg-blue-100 text-blue-700 border-blue-200',
  work: 'bg-indigo-100 text-indigo-700 border-indigo-200',
  personal: 'bg-purple-100 text-purple-700 border-purple-200',
  promotion: 'bg-slate-100 text-slate-700 border-slate-200',
  other: 'bg-gray-100 text-gray-700 border-gray-200',
}

interface ClassifiedEmail {
  id: string | number
  subject: string
  sender: string
  category: string
}

type ClassifyEvent =
  | { type: 'start'; total: number }
  | { type: 'progress'; done: number; total: number; result: ClassifiedEmail | null }
  | { type: 'done'; filter: string; count: number; failed: number }
  | { type: 'error'; detail: string }

async function streamClassification(prompt: string, onEvent: (event: ClassifyEvent) => void): Promise<void> {
  const response = await fetch('/api/classify/stream', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ prompt }),
  })
  if (response.status === 401) throw new Error('Session expired. Please sign in again.')
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => null)
    const detail = typeof body === 'object' && body !== null && 'detail' in body && typeof body.detail === 'string'
      ? body.detail : `Request failed (${response.status})`
    throw new Error(detail)
  }
  if (!response.body) throw new Error('Streaming is not supported by this browser.')

  // The server sends one JSON event per line (NDJSON); a chunk may hold several lines or end mid-line.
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
      if (line.trim()) onEvent(JSON.parse(line) as ClassifyEvent)
    }
  }
  if (buffer.trim()) onEvent(JSON.parse(buffer) as ClassifyEvent)
}

export default function ClassifyEmails() {
  const [prompt, setPrompt] = useState('')
  const [loading, setLoading] = useState(false)
  const [results, setResults] = useState<ClassifiedEmail[]>([])
  const [hasSearched, setHasSearched] = useState(false)
  const [error, setError] = useState('')
  const [failedCount, setFailedCount] = useState(0)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)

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
          setProgress({ done: 0, total: event.total })
        } else if (event.type === 'progress') {
          setProgress({ done: event.done, total: event.total })
          const result = event.result
          if (result) setResults(current => [...current, result])
        } else if (event.type === 'done') {
          setFailedCount(event.failed)
          setHasSearched(true)
        } else {
          throw new Error(event.detail)
        }
      })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not connect to the classification API.')
    } finally {
      setLoading(false)
      setProgress(null)
    }
  }

  return (
    <section className="mt-14 max-w-4xl" aria-labelledby="classification-title">
      <div className="flex items-start gap-4">
        <div className="rounded-2xl bg-indigo-100 p-3 text-indigo-700">
          <Bot size={24} aria-hidden="true" />
        </div>
        <div>
          <h1 id="classification-title" className="text-3xl font-semibold tracking-tight">Classify Emails</h1>
          <p className="mt-3 text-slate-600">Your AI email support assistant for organizing your inbox.</p>
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4 sm:px-6">
          <h2 className="font-semibold">Email classification assistant</h2>
          <p className="mt-1 text-sm text-slate-500">Intent, topic, urgency, billing, and potential scams</p>
        </div>

        <div className="min-h-64 space-y-4 bg-slate-50 p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-indigo-100 p-2 text-indigo-700">
              <Sparkles size={18} aria-hidden="true" />
            </div>
            <div className="max-w-2xl rounded-2xl rounded-tl-sm border border-slate-200 bg-white p-4 text-sm leading-6 text-slate-700">
              <p>Hi! Tell me how you would like to organize your emails. I can classify them by intent, topic, urgency, billing, or possible scam risk.</p>
              <p className="mt-3 font-medium text-slate-900">Try a prompt:</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {suggestions.map(suggestion => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setPrompt(suggestion)}
                    className="rounded-full border border-indigo-200 px-3 py-1 text-left text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {error}
            </div>
          )}

          {failedCount > 0 && (
            <div role="alert" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              {failedCount} {failedCount === 1 ? 'email' : 'emails'} could not be classified, so results may be incomplete.
            </div>
          )}

          {hasSearched && results.length === 0 && !error && (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
              No emails matched that category.
            </div>
          )}

          {loading && progress && progress.total > 0 && (
            <p role="status" className="text-sm text-slate-500">
              Checked {progress.done} of {progress.total} emails...
            </p>
          )}

          {results.length > 0 && (
            <div className="space-y-2 pt-2">
              {results.map((item, idx) => (
                <div
                  key={item.id || idx}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 text-sm"
                >
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-slate-900">{item.subject}</p>
                    <p className="truncate text-xs text-slate-500">{item.sender}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                      categoryColors[item.category] || categoryColors.other
                    }`}
                  >
                    {item.category}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border-t border-slate-200 p-5 sm:p-6">
          <label htmlFor="classification-prompt" className="text-sm font-medium text-slate-700">Your prompt</label>
          <textarea
            id="classification-prompt"
            value={prompt}
            onChange={event => setPrompt(event.target.value)}
            placeholder="Describe how you would like to classify your emails..."
            rows={3}
            className="mt-2 w-full resize-y rounded-xl border border-slate-300 p-3 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p className="flex items-center gap-2 text-sm text-emerald-600">
              <CheckCircle2 size={16} aria-hidden="true" />
              Assistant connected to Gemini classifier.
            </p>
            <button
              type="button"
              onClick={handleSend}
              disabled={!prompt.trim() || loading}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="animate-spin" aria-hidden="true" /> Classifying...
                </>
              ) : (
                <>
                  <Send size={16} aria-hidden="true" /> Send prompt
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </section>
  )
}
