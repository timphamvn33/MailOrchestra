import { Sparkles } from 'lucide-react'

export default function Logo() {
  return (
    <span className="inline-flex items-center gap-2.5 text-lg font-bold tracking-tight text-slate-900">
      <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
        <Sparkles size={21} aria-hidden="true" />
      </span>
      Mail<span className="-ml-2.5 text-indigo-600">Orchestra</span>
    </span>
  )
}