'use client'

import { useState } from 'react'
import { Heart, NotebookPen, Music4, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Separator } from '@/components/ui/separator'
import { useReaderLibraryContext } from '@/components/reader/ReaderLibraryProvider'
import { ReaderNoteDialog } from '@/components/reader/ReaderNoteDialog'

/**
 * The reader's own things, inside the Gear menu — issue #325.
 *
 * Four rows, in the place the operator asked for:
 *
 *   - a heart, which marks the psalm as the reader's favourite;
 *   - a note on the psalm;
 *   - the tune the reader keeps for this psalm, and the means to change it;
 *   - the preference that decides whether their psalms open with their own
 *     tune or with the recommended one.
 *
 * The rows are only there for a signed-in reader. An anonymous visitor sees
 * the Gear menu exactly as before.
 */
export interface ReaderGearSectionProps {
  /** The name of the psalm, for the note's heading. */
  psalmLabel?: string | null
  /** The tune currently in play, which can be kept for this psalm. */
  activeTuneId?: number | null
  /** The name of the tune currently in play. */
  activeTuneName?: string | null
  /** Whether the psalm page already shows a tune, so a pairing is possible. */
  canPairTune?: boolean
}

export function ReaderGearSection({
  psalmLabel = null,
  activeTuneId = null,
  activeTuneName = null,
  canPairTune = false,
}: ReaderGearSectionProps) {
  const context = useReaderLibraryContext()
  const [noteOpen, setNoteOpen] = useState(false)

  // Nothing is drawn for a reader who is not signed in — the Gear menu
  // looks exactly as it did before this feature existed.
  if (!context?.signedIn) return null

  const library = context
  const state = library.state
  const favourite = state?.psalmFavourite ?? false
  const ownTuneId = state?.ownTuneId ?? null
  const preferOwnTune = state?.settings.preferOwnTune ?? false

  async function toggleFavourite() {
    try {
      await library.setPsalmFavourite(!favourite)
      toast(favourite ? 'Removed from your favourites' : 'Added to your favourites')
    } catch {
      toast('That could not be saved. Please try again.')
    }
  }

  async function keepTune() {
    if (activeTuneId == null) return
    try {
      await library.setOwnTune(activeTuneId)
      toast(`“${activeTuneName ?? 'This tune'}” is now your tune for this psalm`)
    } catch {
      toast('That could not be saved. Please try again.')
    }
  }

  async function removeTune() {
    try {
      await library.setOwnTune(null)
      toast('Your tune for this psalm has been removed')
    } catch {
      toast('That could not be saved. Please try again.')
    }
  }

  async function togglePreference() {
    try {
      await library.setSettings({ preferOwnTune: !preferOwnTune })
      toast(
        preferOwnTune
          ? 'Your psalms will open with the recommended tune'
          : 'Your psalms will open with your own tune',
      )
    } catch {
      toast('That could not be saved. Please try again.')
    }
  }

  return (
    <>
      <Separator className="my-2" />

      <div className="space-y-1" data-reader-gear>
        <span className="text-xs text-muted-foreground px-3">Yours:</span>

        {/* The heart — marking the psalm as the reader's favourite. */}
        <button
          type="button"
          data-reader-favourite="psalm"
          aria-pressed={favourite}
          aria-label={
            favourite
              ? 'Remove this psalm from your favourites'
              : 'Add this psalm to your favourites'
          }
          onClick={toggleFavourite}
          className="flex items-center gap-3 w-full h-10 px-3 rounded-md text-sm font-normal text-left text-muted-foreground hover:bg-muted active:scale-[0.95] transition-[transform,background] duration-75 motion-reduce:transition-none"
        >
          <Heart
            className="h-4 w-4 shrink-0"
            fill={favourite ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
          <span>{favourite ? 'In your favourites' : 'Add to favourites'}</span>
        </button>

        {/* The note on the psalm. */}
        <button
          type="button"
          data-reader-note="psalm"
          onClick={() => setNoteOpen(true)}
          className="flex items-center gap-3 w-full h-10 px-3 rounded-md text-sm font-normal text-left text-muted-foreground hover:bg-muted active:scale-[0.95] transition-[transform,background] duration-75 motion-reduce:transition-none"
        >
          <NotebookPen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{state?.psalmNote ? 'Your note' : 'Add a note'}</span>
        </button>

        {/* The tune the reader keeps for this psalm. */}
        {canPairTune && (
          <div className="px-3 py-1 space-y-1">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Music4 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {ownTuneId != null ? 'Your tune is set' : 'No tune of your own yet'}
              </span>
            </div>
            {ownTuneId != null ? (
              <button
                type="button"
                data-reader-own-tune="remove"
                onClick={removeTune}
                className="flex items-center gap-3 w-full h-8 pl-7 rounded-md text-xs text-muted-foreground hover:bg-muted active:scale-[0.95] transition-[transform,background] duration-75"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Remove your tune</span>
              </button>
            ) : (
              <button
                type="button"
                data-reader-own-tune="keep"
                disabled={activeTuneId == null}
                onClick={keepTune}
                className="flex items-center gap-3 w-full h-8 pl-7 rounded-md text-xs text-left text-muted-foreground hover:bg-muted active:scale-[0.95] transition-[transform,background] duration-75 disabled:opacity-40"
              >
                <span>
                  Keep “{activeTuneName ?? 'this tune'}” as your tune for this psalm
                </span>
              </button>
            )}
          </div>
        )}

        {/* The preference that decides how the reader's psalms open. */}
        <button
          type="button"
          role="checkbox"
          aria-checked={preferOwnTune}
          data-reader-prefer-own-tune
          onClick={togglePreference}
          className="flex items-center gap-3 w-full h-10 px-3 rounded-md text-sm font-normal text-left text-muted-foreground hover:bg-muted active:scale-[0.95] transition-[transform,background] duration-75 motion-reduce:transition-none"
        >
          <span
            aria-hidden="true"
            className={[
              'h-4 w-4 shrink-0 rounded border inline-flex items-center justify-center',
              preferOwnTune
                ? 'bg-primary text-primary-foreground border-primary'
                : 'border-muted-foreground',
            ].join(' ')}
          >
            {preferOwnTune ? '✓' : ''}
          </span>
          <span>Open psalms with my own tune</span>
        </button>
      </div>

      <ReaderNoteDialog
        open={noteOpen}
        onOpenChange={setNoteOpen}
        title={psalmLabel ?? 'this psalm'}
        initialNote={state?.psalmNote ?? null}
        onSave={library.setPsalmNote}
      />
    </>
  )
}
