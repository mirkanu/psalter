'use client'

import { useEffect, useState } from 'react'
import Link from '@/components/Link'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'

/**
 * The prompt a visitor who is not signed in is shown when they reach for
 * something that needs an account — issue #337.
 *
 * The reader's own things (favourites, notes, the tune they keep for a
 * psalm) belong to an account. A visitor who has not signed in is told so,
 * and offered the two ways forward: sign in, or make an account. Either way
 * they are brought back to the page they were on.
 *
 * The address is read from the browser when the prompt opens, not from a
 * render, so it carries whatever the visitor had chosen — a tune in the
 * address, a position in a psalm — and not merely the path.
 */

/** The address the visitor is on, with its query, as a relative path. */
function currentPath(): string {
  if (typeof window === 'undefined') return '/'
  return `${window.location.pathname}${window.location.search}`
}

export interface ReaderSignInPromptProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /**
   * What the visitor was trying to do, in a sentence.
   *
   * "Favourites, notes and your own tunes are kept with your account."
   */
  children?: React.ReactNode
}

export function ReaderSignInPrompt({
  open,
  onOpenChange,
  children,
}: ReaderSignInPromptProps) {
  const [path, setPath] = useState('/')

  // The address is taken when the prompt opens, so it is the address the
  // visitor was on when they asked for it.
  useEffect(() => {
    if (open) setPath(currentPath())
  }, [open])

  const callback = encodeURIComponent(path)

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md w-full">
        <DialogHeader>
          <DialogTitle>Sign in to use this</DialogTitle>
          <DialogDescription>
            {children ?? (
              <>
                Favourites, notes and the tune you keep for a psalm are kept
                with your account.
              </>
            )}
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Link
            href={`/login?callbackUrl=${callback}`}
            className="inline-flex items-center justify-center rounded-lg bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80"
          >
            Sign in
          </Link>
          <Link
            href={`/signup?callbackUrl=${callback}`}
            className="inline-flex items-center justify-center rounded-lg border border-border bg-background px-4 py-2 text-sm font-medium transition-colors hover:bg-muted"
          >
            Create an account
          </Link>
        </div>
      </DialogContent>
    </Dialog>
  )
}
