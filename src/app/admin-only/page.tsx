import Link from '@/components/Link'

export default function AdminOnlyPage() {
  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center px-4">
      <div className="text-center space-y-3">
        <p className="text-muted-foreground text-sm">This page is only available to admins.</p>
        <div className="flex flex-col gap-2 items-center">
          <Link
            href="/admin-only/feedback"
            className="text-sm text-primary hover:underline active:bg-muted active:translate-y-px transition-all duration-75"
          >
            Feedback submissions
          </Link>
          <Link
            href="/admin-only/tune-fit-feedback"
            className="text-sm text-primary hover:underline active:bg-muted active:translate-y-px transition-all duration-75"
          >
            Tune fit reports
          </Link>
          <Link
            href="/admin-only/unreferenced-tunes"
            className="text-sm text-primary hover:underline active:bg-muted active:translate-y-px transition-all duration-75"
          >
            Tunes nothing references
          </Link>
        </div>
        <Link href="/" className="text-sm text-primary hover:underline active:bg-muted active:translate-y-px transition-all duration-75">
          Go home
        </Link>
      </div>
    </div>
  )
}
