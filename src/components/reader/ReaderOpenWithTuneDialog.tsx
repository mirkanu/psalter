'use client'

import { useEffect, useState } from 'react'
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
 * records that it has been answered.
 */
export interface ReaderOpenWithTuneDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** The name of the tune the reader keeps for this psalm. */
  tuneName: string | null
  /** Records the answer. `true` means "always use my own tunes". */
  onAnswer: (preferOwnTune: boolean) => Promise<void>
}

export function ReaderOpenWithTuneDialog({
  open,
  onOpenChange,
  tuneName,
  onAnswer,
}: ReaderOpenWithTuneDialogProps) {
  const [saving, setSaving] = useState(false)

  // The question is asked once. A reader who has answered it is not asked
  // again, even when they open a different psalm with their own tune.
  useEffect(() => {
    if (!open) return
    setSaving(false)
  }, [open])

  async function answer(preferOwnTune: boolean) {
    setSaving(true)
    try {
      await onAnswer(preferOwnTune)
      onOpenChange(false)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md w-full">
        <DialogHeader>
          <DialogTitle>Your own tune</DialogTitle>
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
