'use client'

import { useEffect, useRef, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

/**
 * The question a reader is asked the first time they open a psalm they have
 * their own tune for — issue #325.
 *
 * "Always open psalms with my own tunes, or with the recommended one?"
 * The answer is kept as the reader's preference, and the dialog says so,
 * because the reader can change it later in the Gear menu.
 *
 * It is asked once. The `seenOpenModal` flag in the reader's settings
 * records that it has been answered — and, since issue #337, that it has
 * been *dismissed*. A reader who closes the question with the X, or with
 * Escape, has been asked; the question does not come back at the next
 * psalm.
 */
export interface ReaderOpenWithTuneDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The name of the tune the reader keeps for this psalm. */
  tuneName: string | null
  /** Records the answer. `true` means "always use my own tunes". */
  onAnswer: (preferOwnTune: boolean) => Promise<void>
  /**
   * Called when the question is closed without being answered.
   *
   * The reader has been asked either way, so this records the same thing
   * an answer records — only the preference is left as it was.
   */
  onDismiss?: () => Promise<void> | void
}

/** The heading's id, so the focus can be put on the question itself. */
const TITLE_ID = 'reader-open-with-tune-title'

export function ReaderOpenWithTuneDialog({
  open,
  onOpenChange,
  tuneName,
  onAnswer,
  onDismiss,
}: ReaderOpenWithTuneDialogProps) {
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Whether the question was answered in this showing of it. An answer
  // closes the question too, and must not be counted as a dismissal.
  const answeredRef = useRef(false)

  // The question is asked once. A reader who has answered it is not asked
  // again, even when they open a different psalm with their own tune.
  useEffect(() => {
    if (!open) return
    setSaving(false)
    setError(null)
    answeredRef.current = false
  }, [open])

  // Focus lands on the question itself, not on one of the two answers.
  // A reader who has just been interrupted by a dialog should read it
  // before they choose, and a ring around a button reads as though that
  // button were already picked.
  function focusTheQuestion() {
    if (typeof document === 'undefined') return true
    const el = document.getElementById(TITLE_ID)
    return el instanceof HTMLElement ? el : true
  }

  async function answer(preferOwnTune: boolean) {
    setSaving(true)
    setError(null)
    try {
      await onAnswer(preferOwnTune)
      // Marked only once the answer is recorded, so a failed save leaves
      // the question open and a later dismissal still counts.
      answeredRef.current = true
      onOpenChange(false)
    } catch {
      setError('Your answer could not be saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  // The question was closed without an answer — the X, or Escape, or a
  // click outside it. That still counts as having been asked.
  function handleOpenChange(next: boolean) {
    if (!next && !answeredRef.current) {
      void onDismiss?.()
    }
    onOpenChange(next)
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-md w-full" initialFocus={focusTheQuestion}>
        <DialogHeader>
          <DialogTitle id={TITLE_ID} tabIndex={-1}>
            Your own tune
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            You have your own tune for this psalm
            {tuneName ? (
              <>
                {' '}
                — <span className="font-medium text-foreground">{tuneName}</span>
              </>
            ) : null}
            . Would you like psalms to open with your own tunes, or with the
            recommended one?
          </p>
          <p className="text-xs text-muted-foreground">
            You can change this at any time in the ⚙ menu.
          </p>
          {error && <p className="text-destructive text-sm">{error}</p>}
          <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
            <Button
              type="button"
              variant="ghost"
              disabled={saving}
              onClick={() => answer(false)}
            >
              Use the recommended tune
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => answer(true)}
            >
              Always use my own tunes
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
