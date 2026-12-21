'use client'

/**
 * TuneFitReportControl — "this tune does not fit this psalm" (issue #138).
 *
 * The control appears where the answer arises: on the psalm page, beside the
 * tune the psalm is being sung to, and in the precenting set's item row,
 * beside the tune that row carries. Both post to the same endpoint,
 * `POST /api/tune-fit-feedback`.
 *
 * It is a small link that opens a short form with an optional note. The form
 * says plainly that the report will be passed to the webmaster — a visitor is
 * writing to the person who runs the site, not filing a support ticket, and
 * the note is read by a person.
 */

import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogClose,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

export type TuneFitReportSource = 'visitor' | 'precentor'

export interface TuneFitReportControlProps {
  /** The psalm the report is about. */
  psalmId: number
  /** The psalm version named, when the report is about one versification. */
  psalmVersionId?: number | null
  /** The tune the report is about. */
  tuneId: number
  /** The tune's name, for the form's wording. */
  tuneName: string
  /** How the psalm is named in the form, e.g. "Psalm 10". */
  psalmLabel: string
  /** Where the report came from — a visitor or a precentor. */
  source?: TuneFitReportSource
  /** The link's wording. */
  label?: string
  /** A compact icon-only rendering, for tight places such as the sing view's top bar. */
  compact?: boolean
}

export function TuneFitReportControl({
  psalmId,
  psalmVersionId = null,
  tuneId,
  tuneName,
  psalmLabel,
  source = 'visitor',
  label = 'This tune does not fit',
  compact = false,
}: TuneFitReportControlProps) {
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)

  function openForm() {
    setOpen(true)
    setSent(false)
    setError(null)
  }

  async function submit() {
    setSending(true)
    setError(null)
    try {
      const res = await fetch('/api/tune-fit-feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          psalmId,
          psalmVersionId: psalmVersionId ?? null,
          tuneId,
          note: note.trim() || null,
          source,
        }),
      })
      if (!res.ok) {
        setError('Could not send the report. Please try again.')
        return
      }
      setSent(true)
      setNote('')
    } catch {
      setError('Could not send the report. Please try again.')
    } finally {
      setSending(false)
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openForm}
        data-tune-fit-report-link
        data-tour-target="tune-fit-report"
        aria-label={`Report that ${tuneName} does not fit ${psalmLabel}`}
        className={
          compact
            ? 'text-xs text-muted-foreground hover:text-foreground underline decoration-dotted underline-offset-2 inline-flex items-center min-h-8 px-1 shrink-0'
            : 'text-xs text-muted-foreground hover:text-foreground underline decoration-dotted underline-offset-2 text-left'
        }
      >
        {compact ? '⚑' : label}
      </button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next)
          if (!next) {
            setError(null)
            setSent(false)
          }
        }}
      >
        <DialogContent className="max-w-sm max-h-[85dvh] overflow-y-auto">
          <DialogHeader>
            {/* The close button sits in the top-right corner, so the title
                keeps that corner clear — a long psalm name would otherwise
                run under it. */}
            <DialogTitle className="pr-8">
              Report that {tuneName} does not fit {psalmLabel}
            </DialogTitle>
          </DialogHeader>

          {sent ? (
            <p className="text-sm" role="status">
              Thank you — your report has been passed on.
            </p>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor={`tune-fit-note-${tuneId}-${psalmId}`}>
                  Note (optional)
                </Label>
                <Textarea
                  id={`tune-fit-note-${tuneId}-${psalmId}`}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  rows={4}
                  placeholder="What did you notice?"
                  aria-invalid={error ? true : undefined}
                />
                <p className="text-xs text-muted-foreground">
                  Your report will be passed to the webmaster.
                </p>
                {error && (
                  <p role="alert" className="text-xs text-destructive">
                    {error}
                  </p>
                )}
              </div>
              <div className="flex justify-end gap-2">
                <DialogClose render={<Button variant="outline">Cancel</Button>} />
                <Button onClick={() => void submit()} disabled={sending}>
                  {sending ? 'Sending…' : 'Send report'}
                </Button>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  )
}
