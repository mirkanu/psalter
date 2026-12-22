'use client'

/**
 * StanzaSelectorModal — choosing which stanzas of a psalm to sing.
 *
 * A **stanza** is one unit of the metre (a CM stanza is 8.6.8.6) and a **Bible
 * verse** is a scripture division that runs at its own pace across the metre
 * (`docs/research/scottish-psalter-structure.md` §3). The selection is made in
 * stanzas; a verse range is an *input* to it, and is resolved to whole
 * stanzas.
 *
 * The modal offers three ways to choose, all of them landing on the same
 * selection:
 *
 *   - **All** — no selection; the psalm is shown whole.
 *   - **A verse range** — typed, with a live reading of which stanzas it
 *     resolves to, because a range that falls inside a stanza selects the
 *     whole of that stanza.
 *   - **The psalm's stanzas** — as boxes, each labelled with the verse range
 *     it carries, selectable one at a time or as a run by dragging.
 *
 * The skip-in-future control is a device-level preference, not a psalm-level
 * one, so it lives in `localStorage` and never in the URL or the database.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Input } from '@/components/ui/input'
import { useSwipeToDismiss } from '@/hooks/useSwipeToDismiss'
import { SwipeDismissGrabber } from '@/components/SwipeDismissGrabber'
import { cn } from '@/lib/utils'
import type { StanzaLabel } from '@/lib/stanza-verse-labels'
import {
  parseVerseRange,
  resolveVerseRangeToStanzas,
} from '@/lib/stanza-selection'
import { useSkipStanzaSelector } from '@/lib/stanza-selector-preference'

/** How long a touch must stay still before a drag becomes a range selection. */
const LONG_PRESS_MS = 400

/** How far a touch may drift before it is a scroll rather than a long press. */
const DRAG_SLOP_PX = 10

export interface StanzaSelectorModalProps {
  open: boolean
  onClose: () => void
  /** The psalm whose stanzas are being chosen, e.g. "Psalm 23". */
  psalmLabel: string
  /** Every stanza of the psalm, labelled. */
  labels: StanzaLabel[]
  /** The selection currently in force, as stanza indices. */
  selection: number[]
  /** True while the stanza labels are still being fetched. */
  loading?: boolean
  /** True when the stanza labels could not be fetched. */
  failed?: boolean
  /**
   * Called when the visitor chooses. `null` means "all stanzas" — no
   * selection is in force.
   */
  onConfirm: (selection: number[] | null) => void
}

export function StanzaSelectorModal({
  open,
  onClose,
  psalmLabel,
  labels,
  selection,
  loading = false,
  failed = false,
  onConfirm,
}: StanzaSelectorModalProps) {
  const [chosen, setChosen] = useState<number[]>(selection)
  const [range, setRange] = useState('')
  const [skipFuture, setSkipFuture] = useSkipStanzaSelector()

  // The long-press gesture's state. A touch that stays still long enough
  // arms the range selection; a touch that moves first is a scroll.
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const dragStartY = useRef(0)
  const rangeArmed = useRef(false)
  const anchorIndex = useRef<number | null>(null)
  // The mouse's arming function, held while a mouse button is down.
  const mouseArm = useRef<(() => void) | null>(null)
  // Whether the gesture that just ended was a range gesture. A range gesture
  // ends with a click event too, and that click must not toggle a box.
  const rangeGesture = useRef(false)
  const [rangeMode, setRangeMode] = useState(false)

  useEffect(() => {
    if (open) {
      setChosen(selection)
      setRange('')
      rangeArmed.current = false
      anchorIndex.current = null
      setRangeMode(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const handleSkipChange = useCallback(
    (checked: boolean) => {
      setSkipFuture(checked)
    },
    [setSkipFuture],
  )

  // The interpretation of the typed range: which stanzas it resolves to.
  const interpretation = useMemo(() => {
    const trimmed = range.trim()
    if (!trimmed) return null

    const parsed = parseVerseRange(trimmed)
    if (!parsed.ok) {
      return { kind: 'not-a-range' as const, text: 'That is not a verse range.' }
    }

    const resolved = resolveVerseRangeToStanzas(trimmed, labels)
    if (!resolved.ok) {
      return {
        kind: 'no-such-verses' as const,
        text: `This psalm has no verses ${parsed.start}–${parsed.end}.`,
      }
    }

    const stanzas = labels.filter((l) => resolved.stanzas.includes(l.index))
    return {
      kind: 'resolved' as const,
      stanzas: resolved.stanzas,
      text: `Selects ${stanzas.length} ${stanzas.length === 1 ? 'stanza' : 'stanzas'}: ${stanzas.map((l) => l.label).join(', ')}`,
    }
  }, [range, labels])

  const toggleStanza = useCallback((index: number) => {
    setChosen((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index].sort((a, b) => a - b),
    )
  }, [])

  // The long press that arms the range gesture.
  const handlePointerDown = useCallback(
    (index: number, e: React.PointerEvent) => {
      anchorIndex.current = index
      dragStartY.current = e.clientY
      rangeArmed.current = false
      rangeGesture.current = false

      const arm = () => {
        // The timer has fired, so it must not fire again.
        if (longPressTimer.current) {
          clearTimeout(longPressTimer.current)
          longPressTimer.current = null
        }
        rangeArmed.current = true
        setRangeMode(true)
        setChosen((prev) => (prev.includes(index) ? prev : [...prev, index].sort((a, b) => a - b)))
      }

      if (e.pointerType === 'mouse') {
        // A mouse has no scroll to compete with, but a plain click must still
        // toggle one box — so the mouse arms the range gesture on *movement*,
        // not on press. The click that ends a drag is swallowed by the
        // `rangeGesture` flag.
        mouseArm.current = arm
        return
      }

      longPressTimer.current = setTimeout(arm, LONG_PRESS_MS)
    },
    [],
  )

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (longPressTimer.current) {
      // A touch that has drifted is a scroll, not a long press.
      if (Math.abs(e.clientY - dragStartY.current) > DRAG_SLOP_PX) {
        clearTimeout(longPressTimer.current)
        longPressTimer.current = null
      }
      return
    }
    if (!rangeArmed.current) {
      // A mouse drag arms the range gesture once it has moved far enough to
      // be a drag rather than a click.
      if (mouseArm.current && Math.abs(e.clientY - dragStartY.current) > DRAG_SLOP_PX) {
        mouseArm.current()
        mouseArm.current = null
      } else {
        return
      }
    }

    // Range mode: the box under the finger extends the run. The event's target
    // is the element under the finger, and `elementFromPoint` covers the case
    // where the pointer has been captured and the target is stale.
    const target = (e.target as HTMLElement | null)?.closest?.('[data-stanza-index]') as HTMLElement | null
    const under = target ?? (document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-stanza-index]') as HTMLElement | null)
    if (!under) return
    const index = Number(under.dataset.stanzaIndex)
    if (!Number.isFinite(index)) return
    setChosen((prev) => (prev.includes(index) ? prev : [...prev, index].sort((a, b) => a - b)))
  }, [])

  const handlePointerUp = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
    mouseArm.current = null
    // A range gesture ends with a click event as well, and that click must
    // not toggle the box the finger happened to lift on.
    rangeGesture.current = rangeArmed.current
    rangeArmed.current = false
    setRangeMode(false)
  }, [])

  useEffect(() => {
    return () => {
      if (longPressTimer.current) clearTimeout(longPressTimer.current)
    }
  }, [])

  const handleOpenChange = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) onClose()
    },
    [onClose],
  )

  const swipe = useSwipeToDismiss(() => handleOpenChange(false), { enabled: open })

  const selectedCount = chosen.length
  const allSelected = selectedCount === 0 || selectedCount === labels.length

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        ref={swipe.ref}
        className="max-w-md w-full max-h-[90dvh] top-[calc(5dvh+env(safe-area-inset-top,0px))] -translate-y-0 flex flex-col gap-4 swipe-follow"
        initialFocus={() => (typeof window !== 'undefined' && window.innerWidth < 768 ? false : true)}
      >
        <SwipeDismissGrabber />
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            Select Stanzas for {psalmLabel}
          </DialogTitle>
        </DialogHeader>

        <label className="flex items-start gap-3 text-sm text-muted-foreground">
          <Checkbox
            checked={skipFuture}
            onCheckedChange={(checked) => handleSkipChange(checked === true)}
            className="mt-0.5"
          />
          <span>Skip the stanza selector when opening a psalm</span>
        </label>

        <div className="flex flex-col gap-2">
          <label htmlFor="stanza-range" className="text-sm font-medium">
            Verse range
          </label>
          <Input
            id="stanza-range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
            placeholder="Verses, e.g. 1-3"
            maxLength={20}
            inputMode="numeric"
          />
          {interpretation && (
            <p
              data-stanza-interpretation
              className={cn(
                'text-xs',
                interpretation.kind === 'resolved'
                  ? 'text-muted-foreground'
                  : 'text-destructive',
              )}
            >
              {interpretation.text}
            </p>
          )}
          {interpretation?.kind === 'resolved' && (
            <Button
              variant="outline"
              size="sm"
              className="w-fit"
              data-stanza-apply-range
              onClick={() => setChosen(interpretation.stanzas)}
            >
              Choose these stanzas
            </Button>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <p className="text-sm font-medium">Stanzas</p>
          {loading && <p className="text-xs text-muted-foreground">Loading the stanzas…</p>}
          {failed && (
            <p className="text-xs text-destructive">
              The stanzas of this psalm could not be loaded. The psalm can still be opened whole.
            </p>
          )}
          <div
            data-stanza-boxes
            className="flex flex-wrap gap-2 overflow-y-auto"
            style={{ touchAction: 'pan-y' }}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {labels.map((label) => {
              const isSelected = chosen.includes(label.index)
              // A stanza the typed range resolves to is marked, so the visitor
              // can see which boxes the range covers before choosing it.
              const isResolved =
                interpretation?.kind === 'resolved' &&
                interpretation.stanzas.includes(label.index)
              return (
                <button
                  key={label.index}
                  type="button"
                  data-stanza-index={label.index}
                  data-stanza-resolved={isResolved ? '' : undefined}
                  aria-pressed={isSelected}
                  onPointerDown={(e) => handlePointerDown(label.index, e)}
                  onClick={() => {
                    // The click that ends a range gesture must not toggle the
                    // box the finger lifted on.
                    if (rangeGesture.current) {
                      rangeGesture.current = false
                      return
                    }
                    toggleStanza(label.index)
                  }}
                  className={cn(
                    'min-h-11 rounded-lg border px-3 py-2 text-sm transition-colors',
                    isSelected
                      ? 'border-primary bg-primary/10 text-foreground'
                      : 'border-border bg-card text-muted-foreground',
                    isResolved && !isSelected
                      ? 'border-primary/50 border-dashed text-foreground'
                      : '',
                    rangeMode ? 'select-none' : '',
                  )}
                >
                  {label.label}
                </button>
              )
            })}
          </div>
          {rangeMode && (
            <p className="text-xs text-muted-foreground">Drag across the stanzas to select a run.</p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setChosen([])
              onConfirm(null)
              onClose()
            }}
          >
            All stanzas
          </Button>
          <Button
            variant="default"
            size="sm"
            disabled={selectedCount === 0}
            onClick={() => {
              onConfirm(chosen)
              onClose()
            }}
          >
            {selectedCount === 0
              ? 'Sing'
              : `Sing ${selectedCount} ${selectedCount === 1 ? 'stanza' : 'stanzas'}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
