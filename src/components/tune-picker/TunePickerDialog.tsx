'use client'
import { useState } from 'react'
import { Search } from 'lucide-react'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { TuneTable, type TuneRow } from '@/components/TuneTable'
import { TieredTuneRowList, type TieredRowTune } from '@/components/tune-picker/TieredTuneRowList'
import type { AlternateTune, PsalmVersionTuneTiers } from '@/db/queries/tunes'
import { useSwipeToDismiss } from '@/hooks/useSwipeToDismiss'
import { SwipeDismissGrabber } from '@/components/SwipeDismissGrabber'
import { ReaderOwnTuneSection } from '@/components/reader/ReaderOwnTuneSection'

/**
 * Shared tune-picker modal (TPAGE-01, Phase 16-01).
 *
 * Replaces two previously-separate modal components (deleted in this same phase plan): the
 * study-tab surface's compact list modal, and the precentor surface's full-table modal.
 *
 * Both surfaces now call this single component with a `useTable` flag:
 *   - `useTable=false` (default): study-tab style — tiny Dialog, search input, TieredTuneRowList.
 *   - `useTable=true`: precentor style — full-width Dialog, TuneTable inside.
 *
 * The `tunes` prop is the union of both existing call-site types. Both `AlternateTune` and `TuneRow`
 * satisfy the `TieredRowTune` constraint (`id`, `name`), so Mode B's TieredTuneRowList typechecks
 * without a cast. Mode A forwards the same array to TuneTable via a cast — TuneTable's prop is more
 * specific, but the runtime values are unions of those types and the call sites already pass the
 * correct concrete type.
 *
 * Type-narrowing: the `onSelect` callback is typed as
 * `(tune: AlternateTune & TuneRow) => void | Promise<void>` (full intersection, not `Partial`) so
 * both call-site signatures (Mode A: `(tune: TuneRow) => void | Promise<void>`; Mode B:
 * `(tune: AlternateTune) => void`) are contravariantly assignable — the intersection type is
 * structurally assignable to each individual member type, which is what function-parameter
 * contravariance requires. `Partial<TuneRow>` was tried first but fails: several `TuneRow` fields
 * are non-optional, so `AlternateTune & Partial<TuneRow>` is NOT assignable to plain `TuneRow`,
 * breaking the `SetDetail` call site (`handleSelectTune: (tune: TuneRow) => Promise<void>`).
 */
export interface TunePickerDialogProps {
  open: boolean
  onClose: () => void
  /** Union of AlternateTune and TuneRow — both share {@link TieredRowTune} bounds. */
  tunes: readonly (AlternateTune | TuneRow)[]
  /** Optional precentor-only extras. Ignored in Mode B (study-tab). */
  psalmMeter?: string | null
  psalmId?: number | null
  /** Optional tiered grouping. Optional in both modes (null = no tier data, all 'other'). */
  tuneTiers?: PsalmVersionTuneTiers | null
  /** Highlight the currently-active tune in the picker (Mode B only). */
  currentTuneId?: number | null
  onSelect: (tune: AlternateTune & TuneRow) => void | Promise<void>
  /**
   * `false` (default) = study-tab compact list.
   * `true` = precentor full table (TuneTable inside).
   */
  useTable?: boolean
  /**
   * 2026-08-17: true tune-catalog size — see TuneTable's totalTuneCount doc. Mode A only (Mode B's
   * TieredTuneRowList has no count text). Callers whose `tunes` is already the full catalog
   * (e.g. /precent's allTunes) can pass `tunes.length`; callers whose `tunes` is pre-filtered to
   * one meter (Sing view, Study tab) must pass the real total separately.
   */
  totalTuneCount?: number
  /**
   * An optional line of explanation shown at the top of the dialog.
   *
   * 2026-12-15 (psalms/no-default-tune): the picker opens by itself for a
   * psalm with no default tune, and the reason it opened has to be on
   * screen — otherwise the visitor is looking at a list of tunes with no
   * idea why it appeared.
   */
  explanation?: string | null
}

export function TunePickerDialog({
  open,
  onClose,
  tunes,
  psalmMeter,
  psalmId,
  tuneTiers,
  currentTuneId,
  onSelect,
  useTable = false,
  totalTuneCount,
  explanation,
}: TunePickerDialogProps) {
  // Issue #171: a deliberate downward swipe dismisses the modal, through the
  // same controlled open / onOpenChange path as the close button, so Base UI
  // runs its close animation and restores focus.
  const handleOpenChange = (next: boolean) => {
    if (!next) onClose()
  }
  const swipe = useSwipeToDismiss(() => handleOpenChange(false), { enabled: open })

  // Mode A — precentor surface: full TuneTable inside a wide Dialog.
  if (useTable) {
    return (
      <Dialog open={open} onOpenChange={handleOpenChange}>
        <DialogContent
          ref={swipe.ref}
          className="max-w-5xl w-full max-h-[90dvh] top-[calc(5dvh+env(safe-area-inset-top,0px))] -translate-y-0 flex flex-col gap-4 swipe-follow"
          // 2026-08-17: Base UI's Dialog.Popup auto-focuses the first focusable
          // descendant (the search input) on open by default, leaving a stray
          // focus ring on mobile with no keyboard opened. Base UI's own
          // touch-vs-mouse `openType` detection (tried first) had no effect —
          // it relies on inspecting the interaction that triggered the open,
          // which only works via Base UI's own <Dialog.Trigger>. Every dialog
          // here is externally controlled (`open={state}`, toggled by our own
          // onClick handlers, no Dialog.Trigger in the tree), so Base UI never
          // sees a real interaction event to classify. Falling back to the
          // same window.innerWidth check TuneTable's own auto-focus effect
          // already uses successfully for this exact purpose.
          initialFocus={() => typeof window !== 'undefined' && window.innerWidth >= 768}
        >
          {explanation && (
            <p
              data-tune-picker-explanation
              className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 px-3 py-2 text-sm text-amber-900 dark:text-amber-200"
            >
              {explanation}
            </p>
          )}
          {/* Issue #325 — the reader's own tune for this psalm, marked as
              such at the top of the selector. */}
          <ReaderOwnTuneSection
            isCurrent={false}
            onSelect={(tuneId) => {
              const tune = tunes.find((t) => t.id === tuneId)
              if (tune) {
                onSelect(tune as AlternateTune & TuneRow)
                onClose()
              }
            }}
          />
          <DialogHeader>
            {/* Issue #171: the grabber — the platform's "you can drag this
                away" mark. Touch devices only. */}
            <SwipeDismissGrabber />
            <DialogTitle className="text-xl font-semibold">Select Tune</DialogTitle>
          </DialogHeader>
          <div className="overflow-y-auto flex-1 min-h-0">
            <TuneTable
              tunes={tunes as TuneRow[]}
              onSelectTune={(t) => { onSelect(t as AlternateTune & TuneRow); onClose() }}
              hideExport
              initialMeter={psalmMeter}
              hideMeterFilter
              psalmId={psalmId ?? undefined}
              tuneTiers={tuneTiers}
              totalTuneCount={totalTuneCount}
            />
          </div>
        </DialogContent>
      </Dialog>
    )
  }

  // Mode B — study-tab surface: compact Dialog with search + TieredTuneRowList.
  return <StudyTabMode
    open={open}
    onClose={onClose}
    tunes={tunes}
    tuneTiers={tuneTiers}
    currentTuneId={currentTuneId}
    onSelect={onSelect}
    explanation={explanation}
    swipeRef={swipe.ref}
  />
}

interface StudyTabModeProps {
  open: boolean
  onClose: () => void
  tunes: readonly (AlternateTune | TuneRow)[]
  tuneTiers?: PsalmVersionTuneTiers | null
  currentTuneId?: number | null
  onSelect: (tune: AlternateTune & TuneRow) => void | Promise<void>
  explanation?: string | null
  /** Issue #171 — the swipe-to-dismiss surface ref. */
  swipeRef: (el: HTMLElement | null) => void
}

function StudyTabMode({
  open,
  onClose,
  tunes,
  tuneTiers,
  currentTuneId,
  onSelect,
  explanation,
  swipeRef,
}: StudyTabModeProps) {
  const [query, setQuery] = useState('')

  const q = query.trim().toLowerCase()
  const filtered = q
    ? tunes.filter((t) => (t.name ?? '').toLowerCase().includes(q))
    : tunes

  function handleSelect(tune: AlternateTune & TuneRow) {
    onSelect(tune)
    onClose()
    setQuery('')
  }

  // Issue #171: the swipe dismisses through the controlled open /
  // onOpenChange path, exactly as the close button does.
  const handleOpenChange = (next: boolean) => {
    if (!next) onClose()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent
        ref={swipeRef}
        className="max-w-lg max-h-[80dvh] top-[10dvh] -translate-y-0 flex flex-col gap-4 swipe-follow"
      >
        {explanation && (
          <p
            data-tune-picker-explanation
            className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 px-3 py-2 text-sm text-amber-900 dark:text-amber-200"
          >
            {explanation}
          </p>
        )}
        {/* Issue #325 — the reader's own tune for this psalm, marked as such. */}
        <ReaderOwnTuneSection
          isCurrent={false}
          onSelect={(tuneId) => {
            const tune = tunes.find((t) => t.id === tuneId)
            if (tune) handleSelect(tune as AlternateTune & TuneRow)
          }}
        />
        <DialogHeader>
          {/* Issue #171: the grabber — the platform's "you can drag this
              away" mark. Touch devices only. */}
          <SwipeDismissGrabber />
          <DialogTitle>Select a Tune</DialogTitle>
        </DialogHeader>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search tunes…"
            className="pl-9"
            autoFocus
          />
        </div>
        <div className="overflow-y-auto flex-1 -mx-1 px-1">
          {filtered.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-6">No tunes found.</p>
          ) : (
            <TieredTuneRowList<(AlternateTune | TuneRow) & TieredRowTune>
              tunes={filtered as ((AlternateTune | TuneRow) & TieredRowTune)[]}
              tuneTiers={tuneTiers}
              currentTuneId={currentTuneId}
              renderRow={({ tune, isCurrent }) => (
                <button
                  type="button"
                  onClick={() => handleSelect(tune as AlternateTune & TuneRow)}
                  className={`w-full text-left px-3 py-2.5 rounded-md text-sm transition-colors flex items-center justify-between gap-2 ${
                    isCurrent ? 'bg-primary text-primary-foreground' : 'hover:bg-muted'
                  }`}
                >
                  <span className="font-medium truncate">{tune.name}</span>
                </button>
              )}
            />
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
