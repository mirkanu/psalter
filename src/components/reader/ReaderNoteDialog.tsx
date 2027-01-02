'use client'

import { useEffect, useState } from 'react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { Button } from '@/components/ui/button'

/**
 * The editor for a reader's own note on a psalm or a tune — issue #325.
 *
 * The note belongs to the reader alone. It is opened from the Gear menu for
 * a psalm, and from the tune page's own card for a tune.
 *
 * An empty note is a deleted note: the endpoint removes the row rather
 * than keeping an empty one, so "Clear" and "Save" with an empty box mean
 * the same thing and do the same work.
 */
export interface ReaderNoteDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** What the note is about, for the heading. */
  title: string
  /** The note as it stands, or null when there is none. */
  initialNote: string | null
  /** Saves the note. An empty body removes it. */
  onSave: (body: string) => Promise<void>
}

export function ReaderNoteDialog({
  open,
  onOpenChange,
  title,
  initialNote,
  onSave,
}: ReaderNoteDialogProps) {
  const [body, setBody] = useState(initialNote ?? '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // The note is fetched in the browser, so the box starts empty and fills
  // in when the answer arrives. Re-seed whenever the dialog opens, so a
  // note written for one psalm is not carried over to another.
  useEffect(() => {
    if (open) {
      setBody(initialNote ?? '')
      setError(null)
    }
  }, [open, initialNote])

  async function handleSave() {
    setSaving(true)
    setError(null)
    try {
      await onSave(body)
      onOpenChange(false)
    } catch {
      setError('The note could not be saved. Please try again.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md w-full">
        <DialogHeader>
          <DialogTitle>Your note on {title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-muted-foreground">
            This note is yours alone. Nobody else can read it.
          </p>
          <Textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Type anything you want to remember about this…"
            rows={6}
            maxLength={5000}
            aria-label={`Your note on ${title}`}
          />
          {error && <p className="text-destructive text-sm">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              disabled={saving}
            >
              Cancel
            </Button>
            <Button type="button" onClick={handleSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save note'}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
