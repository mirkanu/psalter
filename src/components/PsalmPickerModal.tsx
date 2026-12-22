'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Button } from '@/components/ui/button'
import { PsalmListingGrid, type PsalmRow } from '@/components/PsalmListingGrid'
import { useSwipeToDismiss } from '@/hooks/useSwipeToDismiss'
import { SwipeDismissGrabber } from '@/components/SwipeDismissGrabber'

interface PsalmPickerModalProps {
  open: boolean
  onClose: () => void
  psalms: PsalmRow[]
  title?: string
  // Mode A — precent two-step verse-range flow. If provided, wins.
  onAdd?: (args: { psalmId: number; verseRange: string | null; psalmVersionId: number | null }) => void | Promise<void>
  // Mode B — simple select-and-close (tunes). Used when onAdd is absent.
  onSelect?: (psalm: PsalmRow) => void
  /**
   * Mode C — the caller takes over the navigation.
   *
   * The sing view's picker passes this so that choosing a psalm opens the
   * Stanza Selector for it first, and the psalm is opened with the stanzas
   * the visitor chose. When it is absent, Mode C navigates to
   * `/psalms/{slug}` directly, as it always has.
   */
  onSelectNavigate?: (psalm: PsalmRow) => void
  /**
   * The URL whose response lists a psalm's stanzas.
   *
   * The sing view's picker passes this so that the stanza data is warmed on
   * the pointer signal, alongside the psalm's route payload — the selector
   * needs that data the moment the visitor taps a psalm.
   */
  stanzaDataHref?: (psalm: PsalmRow) => string | null
  // Mode C — neither provided → navigate to /psalms/{slug} and close.
}

export function PsalmPickerModal({
  open,
  onClose,
  psalms,
  title,
  onAdd,
  onSelect,
  onSelectNavigate,
  stanzaDataHref,
}: PsalmPickerModalProps) {
  const [selected, setSelected] = useState<PsalmRow | null>(null)
  const [verseRange, setVerseRange] = useState('')
  const router = useRouter()

  function reset() {
    setSelected(null)
    setVerseRange('')
  }

  function handleClose() {
    onClose()
    reset()
  }

  // Issue #171: a deliberate downward swipe dismisses the modal. It goes
  // through the same path as the close button — the controlled open /
  // onOpenChange path — so Base UI runs its close animation and restores
  // focus to whatever opened the modal.
  const handleOpenChange = (open: boolean) => {
    if (!open) handleClose()
  }
  const swipe = useSwipeToDismiss(() => handleOpenChange(false), { enabled: open })

  async function handleAdd() {
    if (!selected || !onAdd) return
    await onAdd({ psalmId: selected.id, verseRange: verseRange.trim() || null, psalmVersionId: selected.versionId ?? null })
    handleClose()
  }

  let body: React.ReactNode

  if (onAdd) {
    // Mode A — two-step verse-range flow
    body = selected === null ? (
      <div className="overflow-y-auto flex-1 min-h-0">
        <PsalmListingGrid psalms={psalms} hideExport onSelect={(p) => setSelected(p)} />
      </div>
    ) : (
      <div className="flex flex-col gap-4">
        <button
          type="button"
          onClick={() => setSelected(null)}
          className="flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors w-fit"
        >
          <ChevronLeft className="h-4 w-4" />
          Back to psalms
        </button>

        <div className="rounded-lg border border-border bg-muted/40 px-4 py-3">
          <p className="text-sm font-semibold text-foreground">
            {selected.displayLabel}
            {selected.firstLine && (
              <span className="ml-2 font-normal text-muted-foreground">{selected.firstLine}</span>
            )}
          </p>
        </div>

        <div className="flex flex-col gap-1.5">
          <label htmlFor="verse-range" className="text-sm font-medium">
            Verse range (optional)
          </label>
          <Input
            id="verse-range"
            value={verseRange}
            onChange={(e) => setVerseRange(e.target.value)}
            placeholder="Verses, e.g. 1–3 (leave blank for all)"
            maxLength={20}
          />
        </div>

        <Button
          variant="default"
          onClick={handleAdd}
          className="self-end active:scale-[0.97] transition-transform duration-75"
        >
          Add to Set
        </Button>
      </div>
    )
  } else if (onSelect) {
    // Mode B — select-and-close
    body = (
      <div className="overflow-y-auto flex-1 min-h-0">
        <PsalmListingGrid psalms={psalms} hideExport onSelect={(p) => { onSelect(p); onClose() }} />
      </div>
    )
  } else {
    // Mode C — navigate
    body = (
      <div className="overflow-y-auto flex-1 min-h-0">
        <PsalmListingGrid
          psalms={psalms}
          hideExport
          onSelect={(p) => {
            onClose()
            if (onSelectNavigate) {
              onSelectNavigate(p)
              return
            }
            router.push(`/psalms/${p.slug}`)
          }}
          // Only Mode C navigates, so only Mode C tells the grid where a
          // selection leads — and the grid prefetches that one route when the
          // visitor touches the tile. Modes A and B record a value and close;
          // prefetching a psalm page for those would be a request for a page
          // nobody visits.
          selectionHref={(p) => `/psalms/${p.slug}`}
          stanzaDataHref={stanzaDataHref}
        />
      </div>
    )
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        ref={swipe.ref}
        className="max-w-5xl w-full max-h-[90dvh] top-[calc(5dvh+env(safe-area-inset-top,0px))] -translate-y-0 flex flex-col gap-4 swipe-follow"
        initialFocus={() => (typeof window !== 'undefined' && window.innerWidth < 768 ? false : true)}
      >
        <DialogHeader>
          {/* Issue #171: the grabber — the platform's "you can drag this
              away" mark. Touch devices only; the close button in the corner
              stays the explicit way out. */}
          <SwipeDismissGrabber />
          <DialogTitle className="text-xl font-semibold">{title ?? 'Select Psalm'}</DialogTitle>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  )
}
