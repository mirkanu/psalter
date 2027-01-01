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
 */

import { useMemo, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Checkbox } from '@/components/ui/checkbox'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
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
  /** How many days the plan has, when the reader has chosen 'stanzas'. */
  stanzasPlanDays: number | null
}

export function CustomPlanView({
  days,
  ticks: initialTicks,
  mode: initialMode,
  stanzasPerDay: initialStanzasPerDay,
  stanzasPlanDays,
}: CustomPlanViewProps) {
  const router = useRouter()
  const [ticks, setTicks] = useState<string[]>(initialTicks)
  const [mode, setMode] = useState(initialMode)
  const [stanzasPerDay, setStanzasPerDay] = useState(initialStanzasPerDay ?? 4)
  const [pending, startTransition] = useTransition()
  const [error, setError] = useState<string | null>(null)

  const ticked = useMemo(() => new Set(ticks), [ticks])

  const doneCount = useMemo(
    () => days.filter((day) => isDayDone(day, ticked)).length,
    [days, ticked],
  )

  const nextDayIndex = useMemo(
    () => days.findIndex((day) => !isDayDone(day, ticked)),
    [days, ticked],
  )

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
    return (await res.json()) as { plan: { mode: 'days' | 'stanzas'; stanzasPerDay: number | null }; ticks: string[] }
  }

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
    if (result) setTicks(result.ticks)
  }

  function choosePlan(nextMode: 'days' | 'stanzas') {
    setMode(nextMode)
    startTransition(async () => {
      const result = await post({
        mode: nextMode,
        stanzasPerDay: nextMode === 'stanzas' ? stanzasPerDay : null,
      })
      if (result) {
        setTicks(result.ticks)
        // The days themselves are cut on the server, so the page is re-read.
        router.refresh()
      }
    })
  }

  function applyStanzaCount(value: number) {
    setStanzasPerDay(value)
    startTransition(async () => {
      const result = await post({ mode: 'stanzas', stanzasPerDay: value })
      if (result) {
        setTicks(result.ticks)
        router.refresh()
      }
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <section aria-label="How the plan is cut" className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="The plan">
          <Button
            variant={mode === 'days' ? 'default' : 'outline'}
            size="lg"
            aria-pressed={mode === 'days'}
            onClick={() => choosePlan('days')}
            disabled={pending}
          >
            365 days
          </Button>
          <Button
            variant={mode === 'stanzas' ? 'default' : 'outline'}
            size="lg"
            aria-pressed={mode === 'stanzas'}
            onClick={() => choosePlan('stanzas')}
            disabled={pending}
          >
            At most {stanzasPerDay} stanzas a day
          </Button>
        </div>

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1">
            <Label htmlFor="stanzas-per-day">Stanzas a day</Label>
            <Input
              id="stanzas-per-day"
              type="number"
              inputMode="numeric"
              min={1}
              max={20}
              value={stanzasPerDay}
              onChange={(e) => setStanzasPerDay(Math.max(1, Number(e.target.value) || 1))}
              onBlur={(e) => {
                const value = Math.min(20, Math.max(1, Number(e.target.value) || 1))
                setStanzasPerDay(value)
                if (value !== initialStanzasPerDay) applyStanzaCount(value)
              }}
              className="w-24"
            />
          </div>
          <p className="text-sm text-muted-foreground pb-2">
            {stanzasPlanDays !== null
              ? `The same Psalter, in ${stanzasPlanDays} days.`
              : 'The same Psalter, in more days.'}
          </p>
        </div>

        {error && <p className="text-sm text-destructive">{error}</p>}
      </section>

      <section aria-label="Progress" className="text-sm text-muted-foreground">
        {doneCount === days.length ? (
          <p className="text-foreground font-medium">Your plan is finished. Every day is sung.</p>
        ) : (
          <p>
            <span className="text-foreground font-medium">
              {doneCount} of {days.length} days sung
            </span>
            <span className="text-muted-foreground">
              {' '}
              — {days.length - doneCount} to go
            </span>
            {nextDayIndex >= 0 && (
              <>
                {' — next: day '}
                <span className="text-foreground font-medium">{nextDayIndex + 1}</span>
              </>
            )}
          </p>
        )}
      </section>

      <ol className="flex flex-col gap-2">
        {days.map((day) => {
          const progress = dayProgress(day, ticked)
          return (
            <li key={day.index}>
              <div
                className={cn(
                  'flex items-start gap-3 rounded-lg border border-border px-3 py-3',
                  'cursor-pointer',
                  progress.done && 'bg-muted/60',
                )}
                onClick={() => toggleDay(day)}
              >
                <Checkbox
                  checked={progress.done}
                  indeterminate={progress.partly}
                  onCheckedChange={() => toggleDay(day)}
                  // The row is the target, so the box must not toggle twice.
                  onClick={(e: React.MouseEvent) => e.stopPropagation()}
                  aria-label={`Day ${day.index}`}
                  className="mt-0.5 size-5 after:-inset-3"
                />
                <div className="flex min-w-0 flex-col gap-1">
                  <p className="text-sm font-medium">
                    Day {day.index}
                    {day.readingDayNumber !== null && (
                      <span className="text-muted-foreground font-normal">
                        {' '}
                        · plan day {day.readingDayNumber}
                      </span>
                    )}
                  </p>
                  <ul className="flex flex-col gap-1">
                    {day.groups.map((group) => (
                      <li key={group.href} className="text-sm">
                        <a
                          href={group.href}
                          onClick={(e: React.MouseEvent) => e.stopPropagation()}
                          className="text-primary hover:underline underline-offset-4"
                        >
                          Psalm {group.psalmId}
                        </a>
                        <span className="text-muted-foreground">
                          {' '}
                          · {group.verseLabel} · {group.stanzaLabel}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </li>
          )
        })}
      </ol>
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
