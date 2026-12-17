type MessageFiltersProps = {
  sort: 'latest' | 'oldest'
  startDate: string
  endDate: string
  disabled: boolean
  onSortChange: (value: 'latest' | 'oldest') => void
  onStartDateChange: (value: string) => void
  onEndDateChange: (value: string) => void
  onClearFilters: () => void
}

export default function MessageFilters({
  sort,
  startDate,
  endDate,
  disabled,
  onSortChange,
  onStartDateChange,
  onEndDateChange,
  onClearFilters,
}: MessageFiltersProps) {
  return (
    <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:mt-6 sm:p-4">
      <h3 className="mb-3 text-sm font-semibold text-slate-700">
        Filter &amp; Sort
      </h3>

      <fieldset
        disabled={disabled}
        className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4 sm:gap-4"
      >
        {/* Sort */}
        <label className="grid min-w-0 gap-1.5 text-xs sm:text-sm">
          <span className="font-medium text-slate-600">
            Sort by
          </span>

          <select
            value={sort}
            onChange={event =>
              onSortChange(event.target.value as 'latest' | 'oldest')
            }
            className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          >
            <option value="latest">Latest first</option>
            <option value="oldest">Oldest first</option>
          </select>
        </label>

        {/* Start Date */}
        <label className="grid min-w-0 gap-1.5 text-xs sm:text-sm">
          <span className="font-medium text-slate-600">
            From date
          </span>

          <input
            type="date"
            value={startDate}
            onChange={event => onStartDateChange(event.target.value)}
            className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </label>

        {/* End Date */}
        <label className="grid min-w-0 gap-1.5 text-xs sm:text-sm">
          <span className="font-medium text-slate-600">
            To date
          </span>

          <input
            type="date"
            value={endDate}
            onChange={event => onEndDateChange(event.target.value)}
            className="h-10 w-full min-w-0 rounded-lg border border-slate-300 bg-white px-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
          />
        </label>

        {/* Clear Filters */}
        <div className="flex items-end">
          <button
            type="button"
            onClick={onClearFilters}
            className="min-h-10 text-sm font-medium text-indigo-700 transition-colors hover:text-indigo-800"
          >
            Clear filters
          </button>
        </div>
      </fieldset>
    </div>
  )
}