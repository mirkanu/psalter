'use client'

/**
 * StanzaSelectorModal — choosing which verses of a psalm to sing.
 *
 * A **stanza** is one unit of the metre (a CM stanza is 8.6.8.6) and a **Bible
 * verse** is a scripture division that runs at its own pace across the metre
 * (`docs/research/scottish-psalter-structure.md` §3). The selection is made in
 * stanzas; a verse range is an *input* to it, and is resolved to whole
 * stanzas.
 *
 * The modal says **verses**, not stanzas, because that is what the visitor is
 * choosing: a verse is what they know, and the boxes are labelled with the
 * verses each stanza carries. A box reads `1b-2`, not `vv. 1b-2` — the
 * heading above the grid already says "Verses".
 *
 * The modal offers three ways to choose, all of them landing on the same
 * selection:
 *
 *   - **All** — no selection; the psalm is shown whole.
 *   - **A verse range** — typed, with a live reading of which stanzas it
 *     resolves to, because a range that falls inside a stanza selects the
 *     whole of that stanza.
 *   - **The psalm's verses** — as boxes, each labelled with the verse range
 *     it carries, selectable one at a time or as a run by holding and
 *     swiping.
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
  parseVerseRanges,
  resolveVerseRangeToStanzas,
} from '@/lib/stanza-selection'
import { useSkipStanzaSelector } from '@/lib/stanza-selector-preference'

/**
 * How long a touch must stay still before a swipe becomes a range selection.
 *
 * Long enough that a scroll never becomes a selection by accident, short
 * enough that a deliberate hold does not feel like waiting.
 */
const LONG_PRESS_MS = 300

/** How far a touch may drift before it is a scroll rather than a long press. */
const DRAG_SLOP_PX = 10

/** How many placeholder boxes the grid shows while the verses are loading. */
const SKELETON_BOXES = 12

/**
 * The verse box at a point, or at an element.
 *
 * A touch pointer is implicitly captured by the element that received the
 * pointerdown, so a later `pointermove` is retargeted to the box the finger
 * started on — the event's target says where the gesture began, not where the
 * finger is now. The position is therefore the primary answer, and the element
 * the fallback.
 */
function boxAtPoint(x: number, y: number): HTMLElement | null {
  if (typeof document === 'undefined') return null
  // `elementFromPoint` is not implemented in every environment the modal is
  // rendered in (jsdom, for one), so its absence is not an error.
  if (typeof document.elementFromPoint !== 'function') return null
  const el = document.elementFromPoint(x, y)
  return boxWithin(el)
}

function boxWithin(el: EventTarget | null): HTMLElement | null {
  if (!el || typeof (el as HTMLElement).closest !== 'function') return null
  return (el as HTMLElement).closest('[data-verse-index]') as HTMLElement | null
}

export interface StanzaSelectorModalProps {
  open: boolean
  onClose: () => void
  /** The psalm whose verses are being chosen, e.g. "Psalm 23". */
  psalmLabel: string
  /** Every stanza of the psalm, labelled. */
  labels: StanzaLabel[]
  /** The selection currently in force, as stanza indices. */
  selection: number[]
  /** True while the verse labels are still being fetched. */
  loading?: boolean
  /** True when the verse labels could not be fetched. */
  failed?: boolean
  /**
   * Called when the visitor chooses. `null` means "all verses" — no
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
  // The box list, for the native (non-passive) touchmove listener. It is a
  // state rather than a ref because the modal's content is rendered through a
  // portal, and the element does not exist at the first render — the
  // listener has to be attached when the element arrives.
  const [boxesEl, setBoxesEl] = useState<HTMLDivElement | null>(null)
  // The verse-range field, so the dash and comma buttons can hand the focus
  // back to it — and with it the keyboard, which a tap on a button would
  // otherwise close on iOS.
  const rangeRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (open) {
      setChosen(selection)
      setRange('')
      rangeArmed.current = false
      anchorIndex.current = null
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

    const parsed = parseVerseRanges(trimmed)
    if (!parsed.ok) {
      return { kind: 'not-a-range' as const, text: 'That is not a verse range.' }
    }

    const resolved = resolveVerseRangeToStanzas(trimmed, labels)
    if (!resolved.ok) {
      const named = parsed.ranges
        .map((r) => (r.start === r.end ? `${r.start}` : `${r.start}–${r.end}`))
        .join(', ')
      return {
        kind: 'no-such-verses' as const,
        text: `This psalm has no verses ${named}.`,
      }
    }

    const stanzas = labels.filter((l) => resolved.stanzas.includes(l.index))
    return {
      kind: 'resolved' as const,
      stanzas: resolved.stanzas,
      text: `Selects ${stanzas.length} ${stanzas.length === 1 ? 'verse' : 'verses'}: ${stanzas.map((l) => l.verseRange).join(', ')}`,
    }
  }, [range, labels])

  const toggleStanza = useCallback((index: number) => {
    setChosen((prev) =>
      prev.includes(index) ? prev.filter((i) => i !== index) : [...prev, index].sort((a, b) => a - b),
    )
  }, [])

  /**
   * Selects every stanza between two of them, inclusive.
   *
   * A swipe selects the *run* the finger crossed, not only the boxes it
   * happened to touch: a fast swipe skips over boxes, and a visitor who
   * swipes from the first to the last of a passage means all of it.
   */
  const selectRun = useCallback((from: number, to: number) => {
    if (!Number.isFinite(from) || !Number.isFinite(to)) return
    const start = Math.min(from, to)
    const end = Math.max(from, to)
    setChosen((prev) => {
      const next = new Set(prev)
      for (let i = start; i <= end; i++) next.add(i)
      return Array.from(next).sort((a, b) => a - b)
    })
  }, [])

  /**
   * Adds a stanza to the selection. The range gesture only ever adds — a
   * swipe selects a run, it does not toggle.
   */
  const selectStanza = useCallback((index: number) => {
    if (!Number.isFinite(index)) return
    setChosen((prev) => (prev.includes(index) ? prev : [...prev, index].sort((a, b) => a - b)))
  }, [])

  // The long press that arms the range gesture.
  const handlePointerDown = useCallback(
    (index: number, e: React.PointerEvent) => {
      if (e.pointerType === 'touch') return // the touch path is separate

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
        selectRun(index, index)
      }

      // A mouse has no scroll to compete with, but a plain click must still
      // toggle one box — so the mouse arms the range gesture on *movement*,
      // not on press. The click that ends a drag is swallowed by the
      // `rangeGesture` flag.
      mouseArm.current = arm
    },
    [selectRun],
  )

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (e.pointerType === 'touch') return // the touch path is separate
    if (longPressTimer.current) {
      // A pointer that has drifted is a scroll, not a long press.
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

    // Range mode: the box under the pointer extends the run.
    const under = boxAtPoint(e.clientX, e.clientY) ?? boxWithin(e.target)
    if (!under) return
    const index = Number(under.dataset.verseIndex)
    selectRun(anchorIndex.current ?? index, index)
  }, [selectRun])

  const handlePointerUp = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
    mouseArm.current = null
    // A range gesture ends with a click event as well, and that click must
    // not toggle the box the pointer happened to lift on.
    rangeGesture.current = rangeArmed.current
    rangeArmed.current = false
  }, [])

  /**
   * The touch path.
   *
   * Touch is handled with touch events rather than pointer events, for two
   * reasons that both bite on a phone:
   *
   *  - A touch pointer is implicitly captured by the element that received the
   *    pointerdown, so every later `pointermove` is retargeted to the box the
   *    finger started on. The event's target says where the gesture began,
   *    not where the finger is now.
   *  - A touch that moves is a scroll, and the browser cancels the pointer
   *    stream when it takes the gesture for scrolling. The touch events keep
   *    coming, and a `preventDefault` on them stops the scroll once the long
   *    press has armed the range selection.
   *
   * The long press is what distinguishes the two gestures: a touch that stays
   * still for 300 ms becomes a range selection, and a touch that moves first
   * is a scroll.
   */
  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      const touch = e.touches[0]
      if (!touch) return
      dragStartY.current = touch.clientY
      rangeArmed.current = false
      rangeGesture.current = false
      anchorIndex.current = null

      // The anchor is the box the touch went down on. The event's target is
      // that box — a touch's target does not change during the gesture — so
      // it is the reliable answer here, with the position as the fallback.
      const under = boxWithin(e.target) ?? boxAtPoint(touch.clientX, touch.clientY)
      if (under) anchorIndex.current = Number(under.dataset.verseIndex)

      longPressTimer.current = setTimeout(() => {
        longPressTimer.current = null
        rangeArmed.current = true
        const index = anchorIndex.current
        if (index != null && Number.isFinite(index)) selectStanza(index)
      }, LONG_PRESS_MS)
    },
    [selectStanza],
  )

  const handleTouchEnd = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current)
      longPressTimer.current = null
    }
    // A range gesture ends with a click event as well, and that click must
    // not toggle the box the finger happened to lift on.
    rangeGesture.current = rangeArmed.current
    rangeArmed.current = false
  }, [])

  /**
   * The touchmove listener, attached natively.
   *
   * React attaches its touch listeners passively, so `preventDefault` in an
   * `onTouchMove` handler is ignored — and the scroll it is meant to stop
   * would win. A native listener with `passive: false` can prevent it.
   *
   * The scroll is stopped only once the long press has armed the range
   * gesture. Before that the list scrolls, as it should.
   */
  useEffect(() => {
    const el = boxesEl
    if (!el) return

    const onTouchMove = (e: TouchEvent) => {
      const touch = e.touches[0]
      if (!touch) return

      if (longPressTimer.current) {
        // A touch that has drifted is a scroll, not a long press.
        if (Math.abs(touch.clientY - dragStartY.current) > DRAG_SLOP_PX) {
          clearTimeout(longPressTimer.current)
          longPressTimer.current = null
        }
        return
      }
      if (!rangeArmed.current) return

      // The range gesture has taken over: the list must not scroll.
      if (e.cancelable) e.preventDefault()

      const under = boxAtPoint(touch.clientX, touch.clientY) ?? boxWithin(e.target)
      if (!under) return
      const index = Number(under.dataset.verseIndex)
      selectRun(anchorIndex.current ?? index, index)
    }

    el.addEventListener('touchmove', onTouchMove, { passive: false })
    return () => {
      el.removeEventListener('touchmove', onTouchMove)
    }
  }, [boxesEl, selectRun])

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

  /** Appends a character to the typed range — the keypad's missing keys. */
  const appendToRange = useCallback((char: string) => {
    setRange((prev) => (prev.length >= 20 ? prev : prev + char))
  }, [])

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
            Select verses for {psalmLabel}
          </DialogTitle>
        </DialogHeader>

        {/* The scrolling body. The dialog's height is capped, so this is what
            scrolls when a psalm has more verses than fit — the footer stays
            where it is, and the grid is never cut off. */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain flex flex-col gap-4">
          <label className="flex items-start gap-3 text-sm text-muted-foreground">
            <Checkbox
              checked={skipFuture}
              onCheckedChange={(checked) => handleSkipChange(checked === true)}
              className="mt-0.5"
            />
            <span>Skip the verse selector when opening a psalm</span>
          </label>

          <div className="flex flex-col gap-2">
            <label htmlFor="verse-range" className="text-sm font-medium">
              Verse range
            </label>
            <Input
              id="verse-range"
              ref={rangeRef}
              value={range}
              onChange={(e) => setRange(e.target.value)}
              placeholder="Verses, e.g. 1-3"
              maxLength={20}
              inputMode="numeric"
            />
            {/* A numeric keypad has no dash and no comma, and a range needs
                both — so the two characters are offered as buttons.

                iOS offers no way to put a character on the numeric keypad: it
                has digits, and in some locales a decimal separator, and no
                API to add anything else. So the buttons are the whole
                answer on a phone.

                The buttons must not take the focus: a tap on a button
                blurs the field, and a blurred field loses the keyboard —
                which on iOS means the visitor taps a dash, the keyboard
                closes, and the digits they were about to type have nowhere
                to go. `onMouseDown`'s default is the focus change, so
                preventing it keeps the field — and the keyboard — where they
                are. */}
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 min-w-10 px-2"
                aria-label="Insert a dash"
                data-insert-dash
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  appendToRange('-')
                  rangeRef.current?.focus()
                }}
              >
                –
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-8 min-w-10 px-2"
                aria-label="Insert a comma"
                data-insert-comma
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  appendToRange(',')
                  rangeRef.current?.focus()
                }}
              >
                ,
              </Button>
              <span className="text-xs text-muted-foreground">
                For several ranges, separate them with a comma
              </span>
            </div>
            {interpretation && (
              <p
                data-verse-interpretation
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
              /* Choosing the range is choosing the verses: the button
                 applies the selection and closes the selector, which opens
                 the psalm — the same as the footer's button. Setting the
                 selection and leaving the modal open made the visitor
                 choose twice, which is what the operator found. */
              <Button
                variant="outline"
                size="sm"
                className="w-fit"
                data-apply-range
                onClick={() => {
                  setChosen(interpretation.stanzas)
                  onConfirm(interpretation.stanzas)
                  onClose()
                }}
              >
                Choose these verses
              </Button>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <p className="text-sm font-medium">Verses</p>
            {/* The gesture is always explained, not only once the visitor
                has discovered it. */}
            <p className="text-xs text-muted-foreground">
              Hold and swipe to select a range
            </p>
            {failed && (
              <p className="text-xs text-destructive">
                The verses of this psalm could not be loaded. The psalm can still be opened whole.
              </p>
            )}
            <div
              data-verse-boxes
              // A swipe that starts in the grid is the grid's, not the
              // modal's: the visitor is holding and swiping to choose
              // verses, and a dismissal would take the modal away mid-gesture.
              data-swipe-dismiss-ignore
              className="flex flex-wrap gap-2"
              style={{ touchAction: 'pan-y' }}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchEnd}
              ref={setBoxesEl}
            >
              {loading
                ? Array.from({ length: SKELETON_BOXES }, (_, i) => (
                    <div
                      key={i}
                      data-verse-skeleton
                      aria-hidden
                      className="h-11 min-w-16 animate-pulse rounded-lg border border-border bg-muted/60"
                    />
                  ))
                : labels.map((label) => {
                    const isSelected = chosen.includes(label.index)
                    // A stanza the typed range resolves to is marked, so the
                    // visitor can see which boxes the range covers before
                    // choosing it.
                    const isResolved =
                      interpretation?.kind === 'resolved' &&
                      interpretation.stanzas.includes(label.index)
                    return (
                      <button
                        key={label.index}
                        type="button"
                        data-verse-index={label.index}
                        data-verse-resolved={isResolved ? '' : undefined}
                        aria-pressed={isSelected}
                        onPointerDown={(e) => handlePointerDown(label.index, e)}
                        onClick={() => {
                          // The click that ends a range gesture must not
                          // toggle the box the finger lifted on.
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
                        )}
                      >
                        {label.verseRange}
                      </button>
                    )
                  })}
            </div>
          </div>
        </div>

        {/* The footer is outside the scrolling body, so it is always at the
            bottom of the dialog, and the two buttons are always in the same
            places. */}
        <div data-selector-footer className="flex items-center justify-between gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setChosen([])
              onConfirm(null)
              onClose()
            }}
          >
            All verses
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={() => {
              onConfirm(selectedCount === 0 ? null : chosen)
              onClose()
            }}
          >
            {selectedCount === 0
              ? 'Sing all verses'
              : `Sing ${selectedCount} ${selectedCount === 1 ? 'verse' : 'verses'}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
