'use client'

/**
 * The plan's client island.
 *
 * The plan is computed on the server — the days, their psalms and stanzas, and
 * the addresses that open them — and handed to this component as plain data.
 * What the component owns is the *tick-off*: which stanzas the reader has
 * sung, and the choice of plan.
 *
 * The ticks live against the reader's account (see `/api/custom-plan`), so
 * they survive a reload, a new device, and a change of the stanza count —
 * the count regroups the same stanzas, and the ticks stay on the stanzas.
 *
 * The reader's own progress is in the component's state so that a tap is
 * instant; the server's answer is what it settles to.
 *
 * ## The two modes
 *
 * A reader who has not built a plan is *building* one: the page offers the
 * choice, and there is no list of days to look at, because there is no plan
 * yet. Once the reader has confirmed the plan, the page shows the plan's days
 * and hides the options behind an "Edit plan" control.
 *
 * ## The list
 *
 * The plan is long — 365 days, or more for a custom split — so the list is
 * short: ten days ahead at a time, and the last three days the reader has
 * sung at the top. The days before those are behind "Show previous".
 */

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Minus, Plus, Pencil, RotateCcw } from 'lucide-react'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { cn } from '@/lib/utils'

/** One psalm's stanzas within a day. */
export interface PlanDayGroupView {
  /** The psalm. */
  psalmId: number
  /** The verse range the stanzas carry, e.g. "vv. 11-22". */
  verseLabel: string
  /** The stanzas themselves, e.g. "stanzas 1–2" or "stanza 3". */
  stanzaLabel: string
  /** The address that opens the psalm on these stanzas. */
  href: string
  /** The stanzas' keys, as the ticks record them. */
  keys: string[]
}

/** One day of the plan. */
export interface PlanDayView {
  /** The day's number in the plan. */
  index: number
  /** The daily plan's day the day came from, when it came from one. */
  readingDayNumber: number | null
  /** The psalms the day holds. */
  groups: PlanDayGroupView[]
  /** How many stanzas the day holds. */
  stanzaCount: number
  /** When the day was last ticked, in milliseconds since the epoch. */
  lastTickedAt: number | null
}

/**
 * The plan, as data.
 *
 * The server assembles this — the days are cut from the daily plan's
 * readings there — and hands it to the plan, whether it is rendered by a
 * page of its own or fetched for a tab.
 */
export interface CustomPlanViewData {
  /** The reader's plan settings. */
  plan: {
    mode: 'days' | 'stanzas'
    stanzasPerDay: number | null
    built: boolean
    singlePsalmPerDay: boolean
  }
  /** The stanza keys the reader has ticked. */
  ticks: string[]
  /** The plan's days. */
  days: PlanDayView[]
  /** How many days the 365-day plan has. */
  daysPlanDays: number
  /** How many days a custom split of each stanza count would have. */
  stanzasPlanDays: Record<number, number>
  /** The same, for a split limited to one psalm a day. */
  stanzasPlanDaysSingle: Record<number, number>
}

/** The plan the reader has. */
export interface CustomPlanViewProps {
  /** The plan's days. */
  days: PlanDayView[]
  /** The stanza keys the reader has ticked. */
  ticks: string[]
  /** Which plan the reader has: 'days' or 'stanzas'. */
  mode: 'days' | 'stanzas'
  /** How many stanzas a day may hold, in the 'stanzas' mode. */
  stanzasPerDay: number | null
  /** Whether the reader has confirmed the plan. */
  built: boolean
  /** Whether a custom split is limited to a single psalm a day. */
  singlePsalmPerDay: boolean
  /** How many days the 365-day plan has. */
  daysPlanDays: number
  /**
   * How many days a custom split of each count would have.
   *
   * Keyed by the stanza count, and by whether the split is limited to one
   * psalm a day — so that the stepper can say what the reader's choice would
   * give them before they make it.
   */
  stanzasPlanDays: Record<number, number>
  /** The same, for a split limited to one psalm a day. */
  stanzasPlanDaysSingle: Record<number, number>
  /**
   * Called when the reader has changed the plan.
   *
   * The days themselves are cut on the server, so a change of the cut means
   * new days. A host that shows the plan itself — a server-rendered page —
   * refreshes the page to get them; a host that fetched the plan asks for it
   * again instead.
   */
  onPlanChanged?: () => void
  /**
   * The level of the plan's own heading.
   *
   * The plan is shown in the daily plan's page, which has a heading of its
   * own, so the plan's heading sits under it rather than beside it.
   */
  headingLevel?: 1 | 2
}

/** How many days of the plan are shown at a time. */
const DAYS_SHOWN = 10

/** How many of the reader's sung days are shown at the top. */
const RECENT_DAYS_SHOWN = 3

/** How long after a tick the psalm opens, in milliseconds. */
const OPEN_DELAY_MS = 500

/** The bounds on the stanza count. */
const MIN_STANZAS = 1
const MAX_STANZAS = 20

export function CustomPlanView({
  days,
  ticks: initialTicks,
  mode: initialMode,
  stanzasPerDay: initialStanzasPerDay,
  built: initialBuilt,
  singlePsalmPerDay: initialSinglePsalmPerDay,
  daysPlanDays,
  stanzasPlanDays,
  stanzasPlanDaysSingle,
  onPlanChanged,
  headingLevel = 2,
}: CustomPlanViewProps) {
  const router = useRouter()
  const [ticks, setTicks] = useState<string[]>(initialTicks)
  const [mode, setMode] = useState(initialMode)
  const [stanzasPerDay, setStanzasPerDay] = useState(initialStanzasPerDay ?? 4)
  const [singlePsalmPerDay, setSinglePsalmPerDay] = useState(initialSinglePsalmPerDay)
  const [built, setBuilt] = useState(initialBuilt)
  const [editing, setEditing] = useState(!initialBuilt)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)
  const [visibleDays, setVisibleDays] = useState(DAYS_SHOWN)
  const [showPrevious, setShowPrevious] = useState(false)
  const [choosing, setChoosing] = useState<number | null>(null)
  const [resetting, setResetting] = useState(false)

  const ticked = useMemo(() => new Set(ticks), [ticks])

  const doneCount = useMemo(
    () => days.filter((day) => isDayDone(day, ticked)).length,
    [days, ticked],
  )

  const nextDayIndex = useMemo(
    () => days.findIndex((day) => !isDayDone(day, ticked)),
    [days, ticked],
  )

  // The days the reader has sung, most recently marked off first.
  const sungDays = useMemo(
    () =>
      days
        .filter((day) => isDayDone(day, ticked))
        .sort((a, b) => (b.lastTickedAt ?? 0) - (a.lastTickedAt ?? 0)),
    [days, ticked],
  )

  const recentDays = sungDays.slice(0, RECENT_DAYS_SHOWN)
  const earlierDays = sungDays.slice(RECENT_DAYS_SHOWN)
  const aheadDays = useMemo(
    () => days.filter((day) => !isDayDone(day, ticked)),
    [days, ticked],
  )

  const planDays =
    mode === 'days'
      ? daysPlanDays
      : ((singlePsalmPerDay
          ? stanzasPlanDaysSingle[stanzasPerDay]
          : stanzasPlanDays[stanzasPerDay]) ?? days.length)
  const previewDays =
    mode === 'days'
      ? daysPlanDays
      : ((singlePsalmPerDay
          ? stanzasPlanDaysSingle[stanzasPerDay]
          : stanzasPlanDays[stanzasPerDay]) ?? days.length)

  async function post(body: Record<string, unknown>) {
    const res = await fetch('/api/custom-plan', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) {
      const data = await res.json().catch(() => ({}))
      setError(data.error ?? "Couldn't save that. Check your connection and try again.")
      return null
    }
    setError(null)
    return (await res.json()) as {
      plan: {
        mode: 'days' | 'stanzas'
        stanzasPerDay: number | null
        built: boolean
        singlePsalmPerDay: boolean
      }
      ticks: string[]
    }
  }

  // The psalm opens half a second after the day is ticked. The timer is held
  // so that a second tap replaces the first, and so that the navigation does
  // not happen after the reader has left the page.
  const openTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    return () => {
      if (openTimer.current) clearTimeout(openTimer.current)
    }
  }, [])

  const openPsalm = useCallback(
    (href: string) => {
      if (openTimer.current) clearTimeout(openTimer.current)
      openTimer.current = setTimeout(() => {
        openTimer.current = null
        router.push(href)
      }, OPEN_DELAY_MS)
    },
    [router],
  )

  async function toggleDay(day: PlanDayView) {
    const keys = day.groups.flatMap((g) => g.keys)
    const done = isDayDone(day, ticked)
    // The reader's own progress moves at once; the server settles it.
    setTicks((current) => {
      const set = new Set(current)
      for (const key of keys) {
        if (done) set.delete(key)
        else set.add(key)
      }
      return Array.from(set)
    })
    const result = await post({
      ticks: keys.map((key) => {
        const [versionId, stanzaIndex] = key.split(':').map(Number)
        return { versionId, stanzaIndex, ticked: !done }
      }),
    })
    if (!result) return
    setTicks(result.ticks)
    if (done) return
    // A day that holds one psalm opens it. A day that holds two asks which:
    // the reader may have sung the other one.
    if (day.groups.length === 1) {
      openPsalm(day.groups[0].href)
    } else {
      setChoosing(day.index)
    }
  }

  function choosePsalm(href: string) {
    setChoosing(null)
    openPsalm(href)
  }

  function savePlan() {
    startTransition(async () => {
      const result = await post({
        mode,
        stanzasPerDay: mode === 'stanzas' ? stanzasPerDay : null,
        singlePsalmPerDay,
        built: true,
      })
      if (result) {
        setTicks(result.ticks)
        setBuilt(result.plan.built)
        setEditing(false)
        // The days themselves are cut on the server, so they have to come
        // again: the page that shows them is refreshed, or the host that
        // fetched them is asked to fetch them again.
        if (onPlanChanged) onPlanChanged()
        else router.refresh()
      }
    })
  }

  function cancelEdit() {
    setMode(initialMode)
    setStanzasPerDay(initialStanzasPerDay ?? 4)
    setSinglePsalmPerDay(initialSinglePsalmPerDay)
    setEditing(false)
  }

  function resetProgress() {
    setResetting(false)
    startTransition(async () => {
      const result = await post({ reset: true })
      if (result) {
        setTicks(result.ticks)
        setShowPrevious(false)
        setVisibleDays(DAYS_SHOWN)
      }
    })
  }

  const showOptions = !built || editing
  const Heading = headingLevel === 1 ? 'h1' : 'h2'

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Heading className="text-xl font-semibold text-foreground">
            {built ? 'Your custom version' : 'Build Custom Version'}
          </Heading>
          {built && !editing && (
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setEditing(true)}
                disabled={pending}
              >
                <Pencil className="h-4 w-4" aria-hidden="true" />
                Edit plan
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setResetting(true)}
                disabled={pending}
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reset progress
              </Button>
            </div>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {built
            ? 'The same Psalter as the daily plan, divided the way you can sing it. Tick a day when you have sung it — your place is kept against your account.'
            : 'The same Psalter as the daily plan, divided the way you can sing it. Choose how you want it, and build your plan.'}
        </p>
      </header>

      {showOptions && (
        <section aria-label="How the plan is cut" className="flex flex-col gap-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="The plan">
            <Button
              variant={mode === 'days' ? 'default' : 'outline'}
              size="lg"
              aria-pressed={mode === 'days'}
              onClick={() => setMode('days')}
              disabled={pending}
            >
              365 days
            </Button>
            <Button
              variant={mode === 'stanzas' ? 'default' : 'outline'}
              size="lg"
              aria-pressed={mode === 'stanzas'}
              onClick={() => setMode('stanzas')}
              disabled={pending}
            >
              Custom split
            </Button>
          </div>

          {mode === 'stanzas' && (
            <div className="flex flex-col gap-3">
              <div className="flex flex-wrap items-end gap-4">
                <div className="flex flex-col gap-1">
                  <Label htmlFor="stanzas-per-day">Stanzas a day</Label>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="One stanza fewer a day"
                      onClick={() => setStanzasPerDay((n) => Math.max(MIN_STANZAS, n - 1))}
                      disabled={pending || stanzasPerDay <= MIN_STANZAS}
                    >
                      <Minus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                    <output
                      id="stanzas-per-day"
                      className="min-w-10 text-center text-lg font-semibold tabular-nums"
                    >
                      {stanzasPerDay}
                    </output>
                    <Button
                      variant="outline"
                      size="icon"
                      aria-label="One stanza more a day"
                      onClick={() => setStanzasPerDay((n) => Math.min(MAX_STANZAS, n + 1))}
                      disabled={pending || stanzasPerDay >= MAX_STANZAS}
                    >
                      <Plus className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
                <p className="text-sm text-muted-foreground pb-2">
                  The same Psalter, in {previewDays} days.
                </p>
              </div>

              <div className="flex items-start gap-2">
                <Checkbox
                  id="single-psalm"
                  checked={singlePsalmPerDay}
                  onCheckedChange={(checked) => setSinglePsalmPerDay(checked === true)}
                  disabled={pending}
                  className="mt-0.5 size-5"
                />
                <Label htmlFor="single-psalm" className="text-sm font-normal leading-snug">
                  Limit to a single psalm a day.
                  <span className="block text-muted-foreground">
                    A day then never holds two psalms, so some days hold fewer stanzas
                    than you have chosen.
                  </span>
                </Label>
              </div>
            </div>
          )}

          {mode === 'days' && (
            <p className="text-sm text-muted-foreground">
              The same Psalter, in {daysPlanDays} days — the daily plan, at your own
              pace.
            </p>
          )}

          {error && <p className="text-sm text-destructive">{error}</p>}

          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => savePlan()} disabled={pending}>
              {built ? 'Save plan' : 'Build my plan'}
            </Button>
            {built && (
              <Button variant="ghost" onClick={cancelEdit} disabled={pending}>
                Cancel
              </Button>
            )}
          </div>
        </section>
      )}

      {built && !showOptions && (
        <>
          <section aria-label="Progress" className="text-sm text-muted-foreground">
            {doneCount === days.length ? (
              <p className="text-foreground font-medium">
                Your plan is finished. Every day is sung.
              </p>
            ) : (
              <p>
                <span className="text-foreground font-medium">
                  {doneCount} of {days.length} days sung
                </span>
                <span className="text-muted-foreground"> — {days.length - doneCount} to go</span>
                {nextDayIndex >= 0 && (
                  <>
                    {' — next: day '}
                    <span className="text-foreground font-medium">{nextDayIndex + 1}</span>
                  </>
                )}
              </p>
            )}
            <p className="text-muted-foreground">
              {mode === 'days'
                ? 'The daily plan, at your own pace.'
                : `At most ${stanzasPerDay} stanzas a day, in ${planDays} days.`}
            </p>
          </section>

          {error && <p className="text-sm text-destructive">{error}</p>}

          {earlierDays.length > 0 && !showPrevious && (
            <Button
              variant="outline"
              size="sm"
              className="self-start"
              onClick={() => setShowPrevious(true)}
            >
              Show previous {earlierDays.length} {earlierDays.length === 1 ? 'day' : 'days'}
            </Button>
          )}

          {showPrevious && earlierDays.length > 0 && (
            <section aria-label="Earlier days" className="flex flex-col gap-2">
              {earlierDays.map((day) => (
                <DayRow
                  key={day.index}
                  day={day}
                  ticked={ticked}
                  choosing={choosing === day.index}
                  onToggle={() => toggleDay(day)}
                  onChoose={choosePsalm}
                />
              ))}
            </section>
          )}

          {recentDays.length > 0 && (
            <section aria-label="Recently sung" className="flex flex-col gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Recently sung
              </h2>
              {recentDays.map((day) => (
                <DayRow
                  key={day.index}
                  day={day}
                  ticked={ticked}
                  choosing={choosing === day.index}
                  onToggle={() => toggleDay(day)}
                  onChoose={choosePsalm}
                />
              ))}
            </section>
          )}

          <section aria-label="Days ahead" className="flex flex-col gap-2">
            {aheadDays.slice(0, visibleDays).map((day) => (
              <DayRow
                key={day.index}
                day={day}
                ticked={ticked}
                choosing={choosing === day.index}
                onToggle={() => toggleDay(day)}
                onChoose={choosePsalm}
              />
            ))}
            {aheadDays.length > visibleDays && (
              <Button
                variant="outline"
                className="self-start"
                onClick={() => setVisibleDays((n) => n + DAYS_SHOWN)}
              >
                Load more ({aheadDays.length - visibleDays} more days)
              </Button>
            )}
          </section>
        </>
      )}

      <Dialog open={resetting} onOpenChange={(open) => setResetting(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reset your progress?</DialogTitle>
            <DialogDescription>
              This unticks every day in your plan. Your plan itself — how it is cut —
              is kept.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setResetting(false)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={resetProgress} disabled={pending}>
              Yes, reset my progress
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

/** One day of the plan. */
function DayRow({
  day,
  ticked,
  choosing,
  onToggle,
  onChoose,
}: {
  day: PlanDayView
  ticked: Set<string>
  choosing: boolean
  onToggle: () => void
  onChoose: (href: string) => void
}) {
  const progress = dayProgress(day, ticked)
  return (
    <div
      data-day-index={day.index}
      className={cn(
        'flex items-start gap-3 rounded-lg border border-border px-3 py-3',
        'cursor-pointer',
        progress.done && 'bg-muted/60',
      )}
      onClick={onToggle}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault()
          onToggle()
        }
      }}
    >
      <Checkbox
        checked={progress.done}
        indeterminate={progress.partly}
        onCheckedChange={onToggle}
        // The row is the target, so the box must not toggle twice.
        onClick={(e: React.MouseEvent) => e.stopPropagation()}
        aria-label={`Day ${day.index}`}
        className="mt-0.5 size-5 after:-inset-3"
      />
      <div className="flex min-w-0 flex-col gap-1">
        <p className="text-sm font-medium">
          Day {day.index}
          {day.readingDayNumber !== null && (
            <span className="text-muted-foreground font-normal"> · plan day {day.readingDayNumber}</span>
          )}
        </p>
        <ul className="flex flex-col gap-1">
          {day.groups.map((group) => (
            <li key={group.href} className="text-sm">
              {choosing ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    onChoose(group.href)
                  }}
                  className="text-primary hover:underline underline-offset-4 text-left"
                >
                  Psalm {group.psalmId}
                </button>
              ) : (
                <span className="text-foreground">Psalm {group.psalmId}</span>
              )}
              <span className="text-muted-foreground">
                {' '}
                · {group.verseLabel} · {group.stanzaLabel}
              </span>
            </li>
          ))}
        </ul>
        {choosing && (
          <p className="text-xs text-muted-foreground">
            This day holds two psalms — choose the one to sing.
          </p>
        )}
      </div>
    </div>
  )
}

/** How much of a day is ticked. */
function dayProgress(day: PlanDayView, ticked: Set<string>) {
  let count = 0
  for (const group of day.groups) {
    for (const key of group.keys) {
      if (ticked.has(key)) count++
    }
  }
  const total = day.stanzaCount
  return {
    ticked: count,
    total,
    done: total > 0 && count === total,
    partly: count > 0 && count < total,
  }
}

/** Whether a day is fully ticked. */
function isDayDone(day: PlanDayView, ticked: Set<string>): boolean {
  return dayProgress(day, ticked).done
}
