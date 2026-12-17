type ErrorBannerProps = {
  error: string
}

export default function ErrorBanner({ error }: ErrorBannerProps) {
  if (!error) return null

  return (
    <p
      role="alert"
      className="mt-4 break-words rounded-lg border border-red-100 bg-red-50 p-3 text-xs text-red-800 sm:mt-5 sm:text-sm"
    >
      {error}
    </p>
  )
}