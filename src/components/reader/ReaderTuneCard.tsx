'use client'

import { useState } from 'react'
import { Heart, NotebookPen } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useReaderLibrary } from '@/components/reader/useReaderLibrary'
import { ReaderNoteDialog } from '@/components/reader/ReaderNoteDialog'
import { openReaderSignInPrompt } from '@/lib/reader-signin-store'

/**
 * The reader's own card on a tune's page — issue #325.
 *
 * Two things live here: a heart that marks the tune as the reader's
 * favourite, and a note they have written about the tune.
 *
 * A visitor who is not signed in sees the card too — issue #337. The
 * features are worth advertising, and clicking one says that an account is
 * what it takes.
 */
export function ReaderTuneCard({
  tuneId,
  tuneName,
}: {
  tuneId: number
  tuneName: string
}) {
  const library = useReaderLibrary({ tuneId })
  const [noteOpen, setNoteOpen] = useState(false)

  // The session has not been answered yet, so it is not known whether this
  // is a reader or an anonymous visitor.
  if (!library.sessionChecked) return null

  const signedIn = library.signedIn
  const favourite = library.state?.tuneFavourite ?? false
  const note = library.state?.tuneNote ?? null

  function askToSignIn() {
    openReaderSignInPrompt()
  }

  async function toggleFavourite() {
    if (!signedIn) {
      askToSignIn()
      return
    }
    try {
      await library.setTuneFavourite(!favourite)
      toast(favourite ? 'Removed from your favourites' : 'Added to your favourites')
    } catch {
      toast('That could not be saved. Please try again.')
    }
  }

  function openNote() {
    if (!signedIn) {
      askToSignIn()
      return
    }
    setNoteOpen(true)
  }

  return (
    <div
      data-reader-tune-card
      className="mt-6 flex flex-wrap items-center gap-2"
    >
      <Button
        type="button"
        variant="outline"
        size="sm"
        aria-pressed={signedIn ? favourite : undefined}
        aria-label={
          signedIn
            ? favourite
              ? 'Remove this tune from your favourites'
              : 'Add this tune to your favourites'
            : 'Sign in to add this tune to your favourites'
        }
        data-reader-favourite="tune"
        onClick={toggleFavourite}
      >
        <Heart
          className="size-4"
          fill={signedIn && favourite ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
        {signedIn ? (favourite ? 'In your favourites' : 'Add to favourites') : 'Add to favourites'}
      </Button>

      <Button
        type="button"
        variant="outline"
        size="sm"
        data-reader-note="tune"
        onClick={openNote}
      >
        <NotebookPen className="size-4" aria-hidden="true" />
        {signedIn ? (note ? 'Your note' : 'Add a note') : 'Add a note'}
      </Button>

      {signedIn && (
        <ReaderNoteDialog
          open={noteOpen}
          onOpenChange={setNoteOpen}
          title={tuneName}
          initialNote={note}
          onSave={library.setTuneNote}
        />
      )}
    </div>
  )
}
