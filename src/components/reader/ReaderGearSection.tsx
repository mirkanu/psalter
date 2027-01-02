'use client'

import { useState } from 'react'
import { Heart, NotebookPen, Music4, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Separator } from '@/components/ui/separator'
import { useReaderLibraryContext } from '@/components/reader/ReaderLibraryProvider'
import { ReaderNoteDialog } from '@/components/reader/ReaderNoteDialog'
import { openReaderSignInPrompt } from '@/lib/reader-signin-store'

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
 * A visitor who is not signed in sees the same four rows — issue #337. The
 * features are worth advertising: without them, a visitor never learns the
 * site has them. Clicking a row says that signing in is what it takes, and
 * offers sign in and create account.
 *
 * The tune rows changed with issue #339, the operator's own hands-on test:
 * the menu names the tune the reader keeps, "Change tune" opens the site's
 * tune picker, and "Make active" puts the reader's own tune in play.
 */
export interface ReaderGearSectionProps {
  /** The name of the psalm, for the note's heading. */
  psalmLabel?: string | null
  /** The tune currently in play, which can be kept for this psalm. */
  activeTuneId?: number | null
  /** Whether the psalm page already shows a tune, so a pairing is possible. */
  canPairTune?: boolean
  /**
   * Opens the site's tune picker for this psalm — issue #339.
   *
   * The picker is the sing view's own, so the reader sees the same tunes
   * they see everywhere else for this psalm.
   */
  onRequestTunePicker?: () => void
  /**
   * Makes that tune the one in play for this psalm — issue #339.
   *
   * This is what "Make active" does: the reader's own tune becomes the
   * tune the psalm is playing, and the pairing is kept.
   */
  onMakeTuneActive?: (tuneId: number) => void | Promise<void>
  /**
   * Called when the menu should get out of the way — issue #337.
   *
   * The sign-in prompt is shown above the Gear menu, so the menu closes
   * when the prompt opens.
   */
  onCloseMenu?: () => void
}

export function ReaderGearSection({
  psalmLabel = null,
  activeTuneId = null,
  canPairTune = false,
  onRequestTunePicker,
  onMakeTuneActive,
  onCloseMenu,
}: ReaderGearSectionProps) {
  const context = useReaderLibraryContext()
  const [noteOpen, setNoteOpen] = useState(false)

  // Nothing is drawn where there is no reader state to offer at all.
  if (!context) return null

  // The session has not been answered yet, so it is not known whether this
  // is a reader or an anonymous visitor. Drawing either version now would
  // flash the wrong one.
  if (!context.sessionChecked) return null

  const library = context
  const signedIn = library.signedIn
  const state = library.state
  const favourite = state?.psalmFavourite ?? false
  const ownTuneId = state?.ownTuneId ?? null
  const ownTuneName = state?.ownTuneName ?? null
  const preferOwnTune = state?.settings.preferOwnTune ?? false

  // A visitor who is not signed in is told what the feature is and that an
  // account is what it takes, and is offered the two ways to get one.
  function askToSignIn() {
    onCloseMenu?.()
    openReaderSignInPrompt()
  }

  async function toggleFavourite() {
    if (!signedIn) {
      askToSignIn()
      return
    }
    try {
      await library.setPsalmFavourite(!favourite)
      toast(favourite ? 'Removed from your favourites' : 'Added to your favourites')
    } catch {
      toast('That could not be saved. Please try again.')
    }
  }

  /**
   * Opens the tune picker, so the reader can choose the tune they keep
   * for this psalm — issue #339.
   *
   * The picker is the sing view's own: the reader sees the same tunes they
   * see everywhere else for this psalm, and the tune they choose is kept
   * for this versification and put in play.
   */
  function changeTune() {
    if (!signedIn) {
      askToSignIn()
      return
    }
    onRequestTunePicker?.()
  }

  /**
   * Makes the reader's own tune the tune in play — issue #339.
   *
   * The pairing is kept: this is the tune the reader keeps for this
   * psalm, and now it is also the one being played.
   */
  async function makeTuneActive() {
    if (!signedIn) {
      askToSignIn()
      return
    }
    if (ownTuneId == null) return
    try {
      await onMakeTuneActive?.(ownTuneId)
      toast(`“${ownTuneName ?? 'Your tune'}” is now the tune in play`)
    } catch {
      toast('That could not be saved. Please try again.')
    }
  }

  async function removeTune() {
    if (!signedIn) {
      askToSignIn()
      return
    }
    try {
      await library.setOwnTune(null)
      toast('Your tune for this psalm has been removed')
    } catch {
      toast('That could not be saved. Please try again.')
    }
  }

  async function togglePreference() {
    if (!signedIn) {
      askToSignIn()
      return
    }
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

  function openNote() {
    if (!signedIn) {
      askToSignIn()
      return
    }
    setNoteOpen(true)
  }

  /** The class every row in this section shares. */
  const rowClass =
    'flex items-center gap-3 w-full h-10 px-3 rounded-md text-sm font-normal text-left text-muted-foreground hover:bg-muted active:scale-[0.95] transition-[transform,background] duration-75 motion-reduce:transition-none'

  return (
    <>
      <Separator className="my-2" />

      <div className="space-y-1" data-reader-gear>
        <span className="text-xs text-muted-foreground px-3">Yours:</span>

        {/* The heart — marking the psalm as the reader's favourite. */}
        <button
          type="button"
          data-reader-favourite="psalm"
          aria-pressed={signedIn ? favourite : undefined}
          aria-label={
            signedIn
              ? favourite
                ? 'Remove this psalm from your favourites'
                : 'Add this psalm to your favourites'
              : 'Sign in to add this psalm to your favourites'
          }
          onClick={toggleFavourite}
          className={rowClass}
        >
          <Heart
            className="h-4 w-4 shrink-0"
            fill={signedIn && favourite ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
          <span>{signedIn ? (favourite ? 'In your favourites' : 'Add to favourites') : 'Add to favourites'}</span>
        </button>

        {/* The note on the psalm. */}
        <button
          type="button"
          data-reader-note="psalm"
          onClick={openNote}
          className={rowClass}
        >
          <NotebookPen className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            {signedIn ? (state?.psalmNote ? 'Your note' : 'Add a note') : 'Add a note'}
          </span>
        </button>

        {/* The tune the reader keeps for this psalm. */}
        {canPairTune && (
          <div className="px-3 py-1 space-y-1">
            <div className="flex items-center gap-3 text-sm text-muted-foreground">
              <Music4 className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {signedIn
                  ? ownTuneId != null
                    ? `Your tune: ${ownTuneName ?? 'a tune of your own'}`
                    : 'No tune of your own yet'
                  : 'Keep a tune of your own'}
              </span>
            </div>
            {signedIn && ownTuneId != null ? (
              <>
                {/* Issue #339: the reader's own tune is not the one in play,
                    so it is offered as the tune to make active. */}
                {ownTuneId !== activeTuneId && (
                  <button
                    type="button"
                    data-reader-own-tune="activate"
                    onClick={makeTuneActive}
                    className="flex items-center gap-3 w-full h-8 pl-7 rounded-md text-xs text-left text-muted-foreground hover:bg-muted active:scale-[0.95] transition-[transform,background] duration-75"
                  >
                    <span>Make active</span>
                  </button>
                )}
                <button
                  type="button"
                  data-reader-own-tune="unset"
                  onClick={removeTune}
                  className="flex items-center gap-3 w-full h-8 pl-7 rounded-md text-xs text-muted-foreground hover:bg-muted active:scale-[0.95] transition-[transform,background] duration-75"
                >
                  <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>Unset</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                data-reader-own-tune="change"
                onClick={changeTune}
                className="flex items-center gap-3 w-full h-8 pl-7 rounded-md text-xs text-left text-muted-foreground hover:bg-muted active:scale-[0.95] transition-[transform,background] duration-75"
              >
                <span>Change tune</span>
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
          className={rowClass}
        >
          <span
            aria-hidden="true"
            className={[
              'h-4 w-4 shrink-0 rounded border inline-flex items-center justify-center',
              signedIn && preferOwnTune
                ? 'bg-primary text-primary-foreground border-primary'
                : 'border-muted-foreground',
            ].join(' ')}
          >
            {signedIn && preferOwnTune ? '✓' : ''}
          </span>
          <span>Open psalms with my own tune</span>
        </button>
      </div>

      {signedIn && (
        <ReaderNoteDialog
          open={noteOpen}
          onOpenChange={setNoteOpen}
          title={psalmLabel ?? 'this psalm'}
          initialNote={state?.psalmNote ?? null}
          onSave={library.setPsalmNote}
        />
      )}
    </>
  )
}
