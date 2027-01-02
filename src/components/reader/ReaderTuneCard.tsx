'use client'

import { useState } from 'react'
import { Heart, NotebookPen } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { useReaderLibrary } from '@/components/reader/useReaderLibrary'
import { ReaderNoteDialog } from '@/components/reader/ReaderNoteDialog'

/**
 * The reader's own card on a tune's page — issue #325.
 *
 * Two things live here: a heart that marks the tune as the reader's
 * favourite, and a note they have written about the tune. The card draws
 * nothing for an anonymous visitor.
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

  if (!library.signedIn) return null

  const favourite = library.state?.tuneFavourite ?? false
  const note = library.state?.tuneNote ?? null

  async function toggleFavourite() {
    try {
      await library.setTuneFavourite(!favourite)
      toast(favourite ? 'Removed from your favourites' : 'Added to your favourites')
    } catch {
      toast('That could not be saved. Please try again.')
    }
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
        aria-pressed={favourite}
        data-reader-favourite="tune"
        onClick={toggleFavourite}
      >
        <Heart
          className="size-4"
          fill={favourite ? 'currentColor' : 'none'}
          aria-hidden="true"
        />
        {favourite ? 'In your favourites' : 'Add to favourites'}
      </Button>

      <Button
        type="button"
        variant="outline"
        size="sm"
        data-reader-note="tune"
        onClick={() => setNoteOpen(true)}
      >
        <NotebookPen className="size-4" aria-hidden="true" />
        {note ? 'Your note' : 'Add a note'}
      </Button>

      <ReaderNoteDialog
        open={noteOpen}
        onOpenChange={setNoteOpen}
        title={tuneName}
        initialNote={note}
        onSave={library.setTuneNote}
      />
    </div>
  )
}
