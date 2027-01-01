/**
 * custom-plan — the reader's own plan of the Psalter.
 *
 * The daily plan (`src/lib/daily.ts`) divides the Psalter into 365 days, one
 * reading a day. This module cuts the *same material* two ways:
 *
 *   - `days`    — the year plan as it is: one reading per day.
 *   - `stanzas` — the same material regrouped, so that no day asks for more
 *                 than `x` stanzas. The plan is therefore longer than 365 days,
 *                 for a reader who cannot sing a whole psalm at a sitting but
 *                 does not want to skip anything.
 *
 * ## The unit is a stanza, not a day
 *
 * A tick is recorded against a **stanza** — `(psalm version id, stanza index)`
 * — and not against a day's position in the plan. That is what makes the
 * progress survive a change of `x`: the stanzas stay the same when the plan is
 * regrouped around them, so the ticks stay on them. A day is done when every
 * stanza it holds is ticked, and a day that holds some ticked stanzas and some
 * unticked ones is *partly* done.
 *
 * ## The material comes from the daily plan
 *
 * The material is what the daily plan reads: its 365 readings, each of which
 * is one psalm and a range of verses. Which stanzas a reading covers is not
 * in the database — it depends on the psalm version's own text — so it is
 * *derived*, with the site's own machinery:
 *
 *   - `deriveStanzaLabels` (`src/lib/stanza-verse-labels.ts`) labels every
 *     stanza of a version by the Bible verses it carries.
 *   - `resolveVerseRangeToStanzas` (`src/lib/stanza-selection.ts`) resolves a
 *     range of verses to the stanzas that carry any verse in it. A verse that
 *     runs past a stanza boundary selects the whole of that stanza, which is
 *     the rule the psalm page and the precenting set already follow.
 *
 * ## Which version a reading belongs to
 *
 * A psalm may have two versifications ("45 (First Version)", "45 (Second
 * Version, Recommended)"), and Psalm 119 has twenty-two verse-range sections
 * that are parts of one psalm rather than alternatives. The site already has
 * one rule for this — `resolveCanonicalVersion`
 * (`src/lib/canonical-psalm-version.ts`): the versification marked
 * *Recommended*, and otherwise the lowest version id.
 *
 * The plan follows that rule, with two additions the site does not need:
 *
 *   1. A reading of Psalm 119 names a verse range, and the section whose
 *      label carries that range is the one the reading belongs to.
 *   2. Where the canonical version's text cannot place the reading's verses
 *      — the recommended text of Psalm 148 carries no verse numbers at all —
 *      the reading is placed against a sibling version whose text can. The
 *      day's link then names that version, so the stanzas the day holds and
 *      the stanzas the psalm opens are the same text.
 *
 * Pure module — no DOM, no database, no React. The database lives in
 * `src/db/queries/custom-plan.ts`, which prepares the inputs and calls in
 * here.
 */

import type { StanzaLabel } from './stanza-verse-labels'
import { resolveVerseRangeToStanzas } from './stanza-selection'
import { isVerseRangeSection, resolveCanonicalVersion } from './canonical-psalm-version'

/** How the plan is cut. */
export type PlanMode = 'days' | 'stanzas'

/** One reading of the daily plan: a psalm and a range of verses. */
export interface PlanReading {
  /** The daily plan's day number, 1–365. */
  dayNumber: number
  /** The psalm the reading is of. */
  psalmId: number
  /** The first Bible verse the reading covers, or null when it names none. */
  startingVerse: number | null
  /** The last Bible verse the reading covers, or null when it names none. */
  endingVerse: number | null
}

/**
 * A psalm version, as the plan sees it.
 *
 * `labels` is the version's stanza labels — derived from its text, never
 * stored. A version whose text cannot be read has no labels, and the plan
 * does not use it.
 */
export interface PlanVersion {
  /** The version's own id — the unit a tick is recorded against. */
  id: number
  /** The psalm the version is of. */
  psalmId: number
  /** The version's label, e.g. "45 (Second Version, Recommended)". */
  psalterNumber: string | null
  /** The version's stanza labels, empty when its text cannot be read. */
  labels: StanzaLabel[]
  /** The address of the version, e.g. "45b" or "119-1-8". */
  slug: string
}

/**
 * One stanza: the unit the plan is made of, and the unit a tick is recorded
 * against.
 */
export interface PlanStanza {
  /** The psalm version the stanza belongs to. */
  versionId: number
  /** The psalm the stanza is of. */
  psalmId: number
  /** The stanza's 1-based index within its version. */
  stanzaIndex: number
}

/** The stanzas of one psalm that a day holds. */
export interface PlanGroup {
  /** The psalm. */
  psalmId: number
  /** The psalm version the stanzas belong to. */
  versionId: number
  /** The stanzas' 1-based indices within that version, ascending. */
  stanzaIndices: number[]
}

/** One day of the plan. */
export interface PlanDay {
  /** The day's 1-based number in the plan. */
  index: number
  /** The reading the day came from, when the day holds one whole reading. */
  readingDayNumber: number | null
  /** The stanzas the day holds, grouped by psalm. */
  groups: PlanGroup[]
  /** How many stanzas the day holds. */
  stanzaCount: number
}

/**
 * The plan's material: the stanzas the daily plan reads, in order, each
 * counted once.
 */
export interface PlanMaterial {
  /** The stanzas, in the order the plan reads them. */
  units: PlanStanza[]
  /** The stanzas each reading contributed, by the reading's day number. */
  byReading: Map<number, PlanStanza[]>
}

/**
 * The stanzas a reading covers, and the version they belong to.
 *
 * Returns null when no version of the psalm can place the reading's verses —
 * the reading is then left out of the material, which is the only honest
 * answer when the text cannot say.
 */
export function resolveReadingStanzas(
  reading: PlanReading,
  versions: PlanVersion[],
): { versionId: number; psalmId: number; stanzaIndices: number[] } | null {
  if (versions.length === 0) return null

  const ordered = orderedCandidates(reading, versions)

  for (const candidate of ordered) {
    if (candidate.labels.length === 0) continue
    const range = verseRangeOf(reading)
    if (range === null) continue
    const resolved = resolveVerseRangeToStanzas(range, candidate.labels)
    if (resolved.ok && resolved.stanzas.length > 0) {
      return {
        versionId: candidate.id,
        psalmId: candidate.psalmId,
        stanzaIndices: resolved.stanzas,
      }
    }
  }

  // The version's text cannot place these verses. Take the whole of the
  // version rather than nothing: the reading is of that psalm, and the plan
  // is not a place to lose a psalm.
  for (const candidate of ordered) {
    if (candidate.labels.length === 0) continue
    return {
      versionId: candidate.id,
      psalmId: candidate.psalmId,
      stanzaIndices: candidate.labels.map((l) => l.index),
    }
  }

  return null
}

/**
 * The candidates for a reading, in the order they are tried: the version the
 * reading belongs to first, then its siblings.
 */
function orderedCandidates(reading: PlanReading, versions: PlanVersion[]): PlanVersion[] {
  const sections = versions.filter((v) => isVerseRangeSection(v.psalterNumber))
  if (sections.length > 0) {
    const range = verseRangeOf(reading)
    const exact = range
      ? sections.filter((v) => v.psalterNumber?.includes(`${reading.psalmId}:${range}`))
      : []
    return [...exact, ...sections.filter((v) => !exact.includes(v))]
  }

  const canonical = resolveCanonicalVersion(
    versions.map((v) => ({ id: v.id, psalterNumber: v.psalterNumber })),
  )
  const first = canonical ? versions.find((v) => v.id === canonical.id) : versions[0]
  if (!first) return versions
  return [first, ...versions.filter((v) => v.id !== first.id)]
}

/** The reading's verse range as "start-end", or null when it names none. */
function verseRangeOf(reading: PlanReading): string | null {
  if (reading.startingVerse === null || reading.endingVerse === null) return null
  return `${reading.startingVerse}-${reading.endingVerse}`
}

/**
 * Builds the plan's material from the daily plan's readings.
 *
 * A stanza is counted once, at the reading that claims it first. Two readings
 * can claim the same stanza — a verse that runs past a stanza boundary puts
 * that stanza half in one reading and half in the next — and the plan gives
 * it to the earlier one, so that no stanza is sung twice and none is lost.
 */
export function buildPlanMaterial(
  readings: PlanReading[],
  versions: PlanVersion[],
): PlanMaterial {
  const byPsalm = new Map<number, PlanVersion[]>()
  for (const version of versions) {
    const list = byPsalm.get(version.psalmId) ?? []
    list.push(version)
    byPsalm.set(version.psalmId, list)
  }

  const units: PlanStanza[] = []
  const byReading = new Map<number, PlanStanza[]>()
  const claimed = new Set<string>()

  for (const reading of readings) {
    const resolved = resolveReadingStanzas(reading, byPsalm.get(reading.psalmId) ?? [])
    const stanzas: PlanStanza[] = []
    if (resolved) {
      for (const stanzaIndex of resolved.stanzaIndices) {
        const key = `${resolved.versionId}:${stanzaIndex}`
        if (claimed.has(key)) continue
        claimed.add(key)
        const stanza: PlanStanza = {
          versionId: resolved.versionId,
          psalmId: resolved.psalmId,
          stanzaIndex,
        }
        stanzas.push(stanza)
        units.push(stanza)
      }
    }
    // The reading is recorded even when it holds nothing, so that "the
    // reading's stanzas" is always an answer rather than an absence.
    byReading.set(reading.dayNumber, stanzas)
  }

  return { units, byReading }
}

/**
 * The year plan: one day per reading, holding the stanzas that reading
 * covers.
 */
export function cutByReading(material: PlanMaterial, readings: PlanReading[]): PlanDay[] {
  const days: PlanDay[] = []
  for (const reading of readings) {
    const stanzas = material.byReading.get(reading.dayNumber) ?? []
    if (stanzas.length === 0) continue
    days.push({
      index: days.length + 1,
      readingDayNumber: reading.dayNumber,
      groups: groupStanzas(stanzas),
      stanzaCount: stanzas.length,
    })
  }
  return days
}

/**
 * The stanza-per-day plan: the same material, regrouped so that no day holds
 * more than `x` stanzas.
 *
 * The cut walks the material in order and starts a new day whenever the next
 * stanza would make the day longer than `x`. A day therefore holds at most
 * `x` stanzas, and may hold stanzas of more than one psalm where the cut
 * falls across a reading's boundary.
 *
 * When `singlePsalmPerDay` is set, a day also ends when the next stanza
 * belongs to a different psalm, so no day holds stanzas of two psalms. A day
 * may then hold fewer stanzas than `x` — the psalm it is in ran out first.
 *
 * The rule compares *psalms*, not psalm versions: the sections of Psalm 119
 * are parts of one psalm, and a day may hold more than one of them.
 */
export function cutByStanzaCount(
  material: PlanMaterial,
  x: number,
  singlePsalmPerDay = false,
): PlanDay[] {
  if (!Number.isInteger(x) || x < 1) {
    throw new Error(`a plan of at most ${x} stanzas per day is not a plan`)
  }
  const days: PlanDay[] = []
  let current: PlanStanza[] = []
  for (const stanza of material.units) {
    const full = current.length >= x
    const newPsalm =
      singlePsalmPerDay &&
      current.length > 0 &&
      current[current.length - 1].psalmId !== stanza.psalmId
    if (full || newPsalm) {
      days.push(dayFromStanzas(days.length + 1, current, null))
      current = []
    }
    current.push(stanza)
  }
  if (current.length > 0) {
    days.push(dayFromStanzas(days.length + 1, current, null))
  }
  return days
}

/** A day holding the given stanzas. */
function dayFromStanzas(
  index: number,
  stanzas: PlanStanza[],
  readingDayNumber: number | null,
): PlanDay {
  return {
    index,
    readingDayNumber,
    groups: groupStanzas(stanzas),
    stanzaCount: stanzas.length,
  }
}

/** The stanzas of a day, grouped by the psalm version they belong to. */
export function groupStanzas(stanzas: PlanStanza[]): PlanGroup[] {
  const groups: PlanGroup[] = []
  for (const stanza of stanzas) {
    const last = groups[groups.length - 1]
    if (last && last.versionId === stanza.versionId) {
      last.stanzaIndices.push(stanza.stanzaIndex)
      continue
    }
    groups.push({
      psalmId: stanza.psalmId,
      versionId: stanza.versionId,
      stanzaIndices: [stanza.stanzaIndex],
    })
  }
  return groups
}

/**
 * The address of a psalm, on the stanzas a day holds for it.
 *
 * The version is named in the address, so the psalm that opens is the very
 * text whose stanzas the day holds — the stanza indices of one version mean
 * nothing in another.
 */
export function planGroupHref(group: PlanGroup, versions: PlanVersion[]): string {
  const version = versions.find((v) => v.id === group.versionId)
  const slug = version?.slug ?? String(group.psalmId)
  const stanzas = group.stanzaIndices.join(',')
  return `/psalms/${slug}?stanzas=${stanzas}`
}

/** The key a tick is recorded against. */
export function stanzaKey(versionId: number, stanzaIndex: number): string {
  return `${versionId}:${stanzaIndex}`
}

/** Parses a tick key back into its parts. */
export function parseStanzaKey(key: string): { versionId: number; stanzaIndex: number } | null {
  const m = /^(\d+):(\d+)$/.exec(key)
  if (!m) return null
  return { versionId: Number(m[1]), stanzaIndex: Number(m[2]) }
}

/**
 * How much of a day is done.
 *
 * `ticked` is the set of ticked stanza keys.
 */
export function dayProgress(day: PlanDay, ticked: Set<string>): { ticked: number; total: number; done: boolean } {
  let count = 0
  for (const group of day.groups) {
    for (const index of group.stanzaIndices) {
      if (ticked.has(stanzaKey(group.versionId, index))) count++
    }
  }
  return { ticked: count, total: day.stanzaCount, done: count === day.stanzaCount && day.stanzaCount > 0 }
}

/** The first day of the plan that is not yet done, or null when it is finished. */
export function nextDay(days: PlanDay[], ticked: Set<string>): PlanDay | null {
  for (const day of days) {
    if (!dayProgress(day, ticked).done) return day
  }
  return null
}
