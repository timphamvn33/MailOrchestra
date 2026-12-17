import { Loader2 } from 'lucide-react'

export type PaginationNavProps = {
  currentPage: number
  totalKnownPages: number
  hasNextPage: boolean
  loadingMessages: boolean
  loadingPage?: number | null
  onPageChange: (page: number) => void
}

export default function PaginationNav({
  currentPage,
  totalKnownPages,
  hasNextPage,
  loadingMessages,
  loadingPage = null,
  onPageChange,
}: PaginationNavProps) {
  if (totalKnownPages <= 0) return null

  const pages = Array.from({ length: totalKnownPages }, (_, idx) => idx + 1)

  return (
    <nav
      aria-label="Email pages"
      className=" flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-xs backdrop-blur-xs lg:sticky lg:top-0 lg:z-20"
    >
      <button
        type="button"
        disabled={loadingMessages || currentPage <= 1}
        onClick={() => onPageChange(currentPage - 1)}
        className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Previous
      </button>

      <div className="flex flex-wrap items-center gap-1.5">
        {pages.map(pageNum => {
          const isActive = pageNum === currentPage
          const isLoadingThisPage = loadingMessages && loadingPage === pageNum

          return (
            <button
              key={pageNum}
              type="button"
              disabled={loadingMessages || isActive}
              onClick={() => onPageChange(pageNum)}
              aria-current={isActive ? 'page' : undefined}
              className={`inline-flex min-w-9 cursor-pointer items-center justify-center rounded-lg border px-3 py-1.5 text-sm font-medium transition ${
                isActive
                  ? 'border-indigo-600 bg-indigo-600 text-white'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40'
              }`}
            >
              {isLoadingThisPage ? (
                <Loader2 size={14} className="animate-spin" />
              ) : (
                pageNum
              )}
            </button>
          )
        })}
      </div>

      <button
        type="button"
        disabled={loadingMessages || (!hasNextPage && currentPage >= totalKnownPages)}
        onClick={() => onPageChange(currentPage + 1)}
        className="cursor-pointer rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
      >
        Next
      </button>
    </nav>
  )
}