/**
 * custom-plan — the plan's material, from the database.
 *
 * The plan is made of the daily plan's readings and the stanzas they cover.
 * Both come from here; the cutting itself is in `src/lib/custom-plan.ts`,
 * which is pure and takes what this module prepares.
 *
 * The stanza labels are **derived** from each version's text, never read from
 * or written to the database — the same rule the psalm page follows
 * (`src/lib/stanza-verse-labels.ts`).
 */

import { cache } from 'react'
import { and, asc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { customPlans, customPlanTicks, dailyReadings, psalmVersions } from '@/db/schema'
import { deriveStanzaLabels } from '@/lib/stanza-verse-labels'
import { deriveVersionSlug, stripStar } from '@/lib/psalm-slugs'
import { stanzaKey } from '@/lib/custom-plan'
import type { PlanReading, PlanVersion } from '@/lib/custom-plan'
import type { StructuredLyrics } from '@/lib/lyrics-structured'

/** The daily plan's 365 readings, in order. */
export async function fetchPlanReadings(): Promise<PlanReading[]> {
  const rows = await db
    .select({
      dayNumber: dailyReadings.dayNumber,
      psalmId: dailyReadings.psalmId,
      startingVerse: dailyReadings.startingVerse,
      endingVerse: dailyReadings.endingVerse,
    })
    .from(dailyReadings)
    .orderBy(asc(dailyReadings.dayNumber))

  return rows
    // A reading with no psalm names nothing the plan could cut, and the
    // daily plan itself shows it as absent.
    .filter((row): row is { dayNumber: number; psalmId: number; startingVerse: number | null; endingVerse: number | null } =>
      row.psalmId !== null,
    )
    .map((row) => ({
      dayNumber: row.dayNumber,
      psalmId: row.psalmId,
      startingVerse: row.startingVerse,
      endingVerse: row.endingVerse,
    }))
}

/**
 * Every psalm version, with its stanza labels and its address.
 *
 * A version whose structured lyrics are missing has no labels and cannot be
 * used by the plan: the plan's unit is a stanza of a version, and a version
 * whose stanzas cannot be labelled cannot carry one. The plan's rule then
 * falls to a sibling version of the same psalm — see
 * `resolveReadingStanzas` in `src/lib/custom-plan.ts`.
 *
 * Memoised for the request, so that the page and anything it renders read
 * the versions once.
 */
export const fetchPlanVersions = cache(async function fetchPlanVersions(): Promise<PlanVersion[]> {
  const rows = await db
    .select({
      id: psalmVersions.id,
      psalmId: psalmVersions.psalmId,
      psalterNumber: psalmVersions.psalterNumber,
      lyrics: psalmVersions.lyricsStructured,
    })
    .from(psalmVersions)
    .orderBy(asc(psalmVersions.id))

  const countByPsalm = new Map<number, number>()
  for (const row of rows) {
    if (row.psalmId == null) continue
    countByPsalm.set(row.psalmId, (countByPsalm.get(row.psalmId) ?? 0) + 1)
  }

  return rows.map((row) => {
    const isMultiVersion = row.psalmId != null && (countByPsalm.get(row.psalmId) ?? 0) > 1
    const slug = stripStar(
      deriveVersionSlug(row.psalmId ?? 0, row.psalterNumber, isMultiVersion),
    )
    const lyrics = (row.lyrics ?? null) as StructuredLyrics | null
    return {
      id: row.id,
      psalmId: row.psalmId ?? 0,
      psalterNumber: row.psalterNumber,
      labels: deriveStanzaLabels(lyrics),
      slug,
    }
  })
})

/** The reader's plan settings. */
export interface CustomPlanSettings {
  /** Which cut the reader's plan is: the 365-day year plan, or a custom split. */
  mode: 'days' | 'stanzas';
  /** How many stanzas a day may hold, in the 'stanzas' mode. */
  stanzasPerDay: number | null;
  /** Whether the reader has confirmed the plan. */
  built: boolean;
  /** Whether a custom split is limited to a single psalm a day. */
  singlePsalmPerDay: boolean;
}

/** The reader's plan settings, or null when they have not built one yet. */
export async function fetchCustomPlan(userId: string): Promise<CustomPlanSettings | null> {
  const [row] = await db
    .select({
      mode: customPlans.mode,
      stanzasPerDay: customPlans.stanzasPerDay,
      builtAt: customPlans.builtAt,
      singlePsalmPerDay: customPlans.singlePsalmPerDay,
    })
    .from(customPlans)
    .where(eq(customPlans.userId, userId))
    .limit(1)

  if (!row) return null
  const mode = row.mode === 'stanzas' ? 'stanzas' : 'days'
  return {
    mode,
    stanzasPerDay: row.stanzasPerDay,
    built: row.builtAt !== null,
    singlePsalmPerDay: row.singlePsalmPerDay !== false,
  }
}

/** The reader's ticked stanzas, as the keys the plan records them under. */
export async function fetchCustomPlanTicks(userId: string): Promise<Set<string>> {
  const rows = await db
    .select({
      psalmVersionId: customPlanTicks.psalmVersionId,
      stanzaIndex: customPlanTicks.stanzaIndex,
    })
    .from(customPlanTicks)
    .where(eq(customPlanTicks.userId, userId))

  return new Set(rows.map((r) => stanzaKey(r.psalmVersionId, r.stanzaIndex)))
}

/**
 * When each of the reader's ticked stanzas was ticked.
 *
 * The plan page shows the last few days the reader has sung at the top, and
 * "the last three" means the three most *recently* marked off — not the last
 * three in the order of the plan. This carries the times.
 */
export async function fetchCustomPlanTickTimes(
  userId: string,
): Promise<Map<string, number>> {
  const rows = await db
    .select({
      psalmVersionId: customPlanTicks.psalmVersionId,
      stanzaIndex: customPlanTicks.stanzaIndex,
      tickedAt: customPlanTicks.tickedAt,
    })
    .from(customPlanTicks)
    .where(eq(customPlanTicks.userId, userId))

  const times = new Map<string, number>()
  for (const row of rows) {
    const key = stanzaKey(row.psalmVersionId, row.stanzaIndex)
    const at = row.tickedAt ? row.tickedAt.getTime() : 0
    const previous = times.get(key)
    if (previous === undefined || at > previous) times.set(key, at)
  }
  return times
}

/**
 * Writes the reader's plan settings, creating the row when it is the first.
 *
 * The settings are written whole: the caller reads the reader's current plan,
 * merges the change into it, and writes it back. A partial write would have to
 * know the row's other values, and a mistake there would silently reset the
 * reader's plan.
 */
export async function saveCustomPlan(
  userId: string,
  settings: CustomPlanSettings,
): Promise<void> {
  const values = {
    userId,
    mode: settings.mode,
    stanzasPerDay: settings.mode === 'stanzas' ? settings.stanzasPerDay : null,
    builtAt: settings.built ? new Date() : null,
    singlePsalmPerDay: settings.singlePsalmPerDay,
    updatedAt: new Date(),
  }

  await db
    .insert(customPlans)
    .values(values)
    .onConflictDoUpdate({
      target: customPlans.userId,
      set: {
        mode: values.mode,
        stanzasPerDay: values.stanzasPerDay,
        builtAt: values.builtAt,
        singlePsalmPerDay: values.singlePsalmPerDay,
        updatedAt: values.updatedAt,
      },
    })
}

/**
 * Unticks every day of the reader's plan.
 *
 * The plan itself — its mode, its stanza count and the fact that it was
 * built — is kept: a reset is about the reader's progress, not their choice.
 */
export async function clearCustomPlanTicks(userId: string): Promise<void> {
  await db.delete(customPlanTicks).where(eq(customPlanTicks.userId, userId))
}

/** Ticks a stanza, or unticks it. */
export async function setStanzaTicked(
  userId: string,
  versionId: number,
  stanzaIndex: number,
  ticked: boolean,
): Promise<void> {
  if (ticked) {
    await db
      .insert(customPlanTicks)
      .values({ userId, psalmVersionId: versionId, stanzaIndex })
      .onConflictDoNothing()
    return
  }
  await db
    .delete(customPlanTicks)
    .where(
      and(
        eq(customPlanTicks.userId, userId),
        eq(customPlanTicks.psalmVersionId, versionId),
        eq(customPlanTicks.stanzaIndex, stanzaIndex),
      ),
    )
}
