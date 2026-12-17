export default function PageHeader() {
  return (
    <div className="space-y-2">
      <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl lg:text-3xl">
        Your inbox, orchestrated.
      </h1>

      <p className="max-w-2xl text-sm leading-relaxed text-slate-600 sm:text-base">
        Connect Gmail to read and prepare your unread inbox emails for
        analysis. Your messages remain unread.
      </p>
    </div>
  )
}