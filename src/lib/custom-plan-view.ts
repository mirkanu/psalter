/**
 * custom-plan-view — the reader's plan, as data.
 *
 * The plan is computed on the server: the days come from the daily plan's 365
 * readings, cut by `src/lib/custom-plan.ts`, and the reader's progress is a
 * set of ticked stanzas kept against their account.
 *
 * This module is where that data is assembled, in one place, so that the
 * plan can be shown wherever it is shown — and shown the same way. The daily
 * plan's page shows it in its custom version tab (issue #329), and the tab
 * fetches it from `/api/custom-plan/plan`, which calls this.
 *
 * It is server work: it reads the database and derives the stanza labels of
 * every psalm version. It must never be imported into a client component.
 */

import {
  fetchCustomPlan,
  fetchCustomPlanTicks,
  fetchCustomPlanTickTimes,
  fetchPlanReadings,
  fetchPlanVersions,
} from '@/db/queries/custom-plan'
import {
  buildPlanMaterial,
  cutByReading,
  cutByStanzaCount,
  planGroupHref,
  stanzaKey,
} from '@/lib/custom-plan'
import type {
  PlanDayView,
  PlanDayGroupView,
  CustomPlanViewData,
} from '@/components/custom-plan/CustomPlanView'

/** The largest stanza count a reader may ask for in a day. */
const MAX_STANZAS = 20

/**
 * Builds the reader's plan.
 *
 * The reader's own settings decide the cut; the day counts for every possible
 * stanza count are worked out too, so that the stepper can say what the
 * reader's choice would give them before they make it.
 */
export async function buildCustomPlanView(userId: string): Promise<CustomPlanViewData> {
  const [readings, versions, plan, ticks, tickTimes] = await Promise.all([
    fetchPlanReadings(),
    fetchPlanVersions(),
    fetchCustomPlan(userId),
    fetchCustomPlanTicks(userId),
    fetchCustomPlanTickTimes(userId),
  ])

  const material = buildPlanMaterial(readings, versions)

  const mode = plan?.mode ?? 'days'
  const stanzasPerDay = plan?.stanzasPerDay ?? 4
  const built = plan?.built ?? false
  // The limit to one psalm a day applies to the custom split. The 365-day
  // plan's days are the daily plan's own readings, and splitting the
  // two-psalm days would make it longer than 365 — so the rule is not
  // applied to that cut, but the reader's choice is still theirs, and it is
  // offered to them when they build a custom split.
  const singlePsalmPerDay = plan?.singlePsalmPerDay ?? true

  const days =
    mode === 'stanzas'
      ? cutByStanzaCount(material, stanzasPerDay, singlePsalmPerDay)
      : cutByReading(material, readings)

  const daysPlanDays = cutByReading(material, readings).length
  const stanzasPlanDays: Record<number, number> = {}
  const stanzasPlanDaysSingle: Record<number, number> = {}
  for (let x = 1; x <= MAX_STANZAS; x++) {
    stanzasPlanDays[x] = cutByStanzaCount(material, x, false).length
    stanzasPlanDaysSingle[x] = cutByStanzaCount(material, x, true).length
  }

  const views: PlanDayView[] = days.map((day) => {
    const groups: PlanDayGroupView[] = day.groups.map((group): PlanDayGroupView => {
      const version = versions.find((v) => v.id === group.versionId)
      const labels = group.stanzaIndices
        .map((index) => version?.labels.find((l) => l.index === index))
        .filter((l): l is NonNullable<typeof l> => Boolean(l))
      const first = labels[0]
      const last = labels[labels.length - 1]
      const verseLabel =
        first && last ? `vv. ${first.firstVerse}-${last.lastVerse}` : ''
      const indices = group.stanzaIndices
      const stanzaLabel =
        indices.length === 1
          ? `stanza ${indices[0]}`
          : `stanzas ${indices[0]}–${indices[indices.length - 1]}`
      return {
        psalmId: group.psalmId,
        verseLabel,
        stanzaLabel,
        href: planGroupHref(group, versions),
        keys: group.stanzaIndices.map((index) => stanzaKey(group.versionId, index)),
      }
    })

    return {
      index: day.index,
      readingDayNumber: day.readingDayNumber,
      stanzaCount: day.stanzaCount,
      groups,
      // When the day was last marked off, so that the page can show the days
      // the reader sang most recently at the top.
      lastTickedAt: groups
        .flatMap((group) => group.keys)
        .reduce<number | null>((latest, key) => {
          const at = tickTimes.get(key)
          if (at === undefined) return latest
          return latest === null || at > latest ? at : latest
        }, null),
    }
  })

  return {
    plan: {
      mode,
      stanzasPerDay: plan?.stanzasPerDay ?? null,
      built,
      singlePsalmPerDay,
    },
    ticks: Array.from(ticks),
    // There is no list of days until the plan is built.
    days: built ? views : [],
    daysPlanDays,
    stanzasPlanDays,
    stanzasPlanDaysSingle,
  }
}
