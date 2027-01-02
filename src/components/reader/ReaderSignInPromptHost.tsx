'use client'

/**
 * The prompt that tells a visitor who is not signed in that the reader's own
 * things need an account — issue #337.
 *
 * It is mounted once, at the root of the site, because the places that open
 * it (the Gear menu, the tune page's card) sit inside popovers of their own,
 * and a dialog inside one of those is dismissed by the popover's outside
 * click before the reader can read it. From here it is above everything.
 *
 * The reader is offered the two ways forward — sign in, or make an account —
 * and is brought back to the page they were on either way.
 */

import { ReaderSignInPrompt } from '@/components/reader/ReaderSignInPrompt'
import {
  closeReaderSignInPrompt,
  useReaderSignInPromptOpen,
} from '@/lib/reader-signin-store'

export function ReaderSignInPromptHost(): React.ReactElement | null {
  const open = useReaderSignInPromptOpen()

  return (
    <ReaderSignInPrompt
      open={open}
      onOpenChange={(next) => {
        if (!next) closeReaderSignInPrompt()
      }}
    />
  )
}
