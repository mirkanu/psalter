// Where the confirmation link lands — issue #325.
//
// The link either confirms the address and sends the reader back to where
// they came from, or it did not work — expired, or already used. The page
// says which, plainly, and offers a way on either way.

import Link from '@/components/Link'
import { ResendVerificationForm } from '@/components/reader/ResendVerificationForm'

export const dynamic = 'force-dynamic'

const BUTTON_CLASS =
  'inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80 active:translate-y-px'

export default async function ReaderVerifyPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>
}) {
  const { status } = await searchParams
  const expired = status === 'expired' || status === 'used'

  return (
    <div className="min-h-[calc(100vh-3.5rem)] flex items-center justify-center bg-background px-4 py-10">
      <div className="w-full max-w-sm space-y-4 text-center">
        {expired ? (
          <>
            <h1 className="text-xl font-semibold text-foreground">
              That link has expired
            </h1>
            <p className="text-sm text-muted-foreground">
              The confirmation link has either expired or been used already. Your
              account is still yours — you can ask for another link below.
            </p>
            <ResendVerificationForm />
            <Link href="/login" className={BUTTON_CLASS}>
              Go to sign in
            </Link>
          </>
        ) : (
          <>
            <h1 className="text-xl font-semibold text-foreground">
              Thank you — your address is confirmed
            </h1>
            <p className="text-sm text-muted-foreground">
              You can now be reached if you ever forget your password.
            </p>
            <Link href="/" className={BUTTON_CLASS}>
              Go to the Psalter
            </Link>
          </>
        )}
      </div>
    </div>
  )
}
