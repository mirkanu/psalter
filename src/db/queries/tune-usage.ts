/**
 * tune-usage — how widely a tune is used (issue #96).
 *
 * Three questions, three joins over tables the site already holds:
 *
 *   - how many recorded services sang it — `service_items`;
 *   - how many precenting sets chose it — `set_items`;
 *   - whether anything references it at all — `psalm_version_tunes`
 *     (recommended or backup), `psalm_version_historical_tunes`, or a
 *     service.
 *
 * The counts are read at build time, inside the same cached reads the public
 * pages already use (design.md D6), so the pages stay prerendered and the
 * figures change at the next redeploy — as every other figure on those pages
 * does.
 *
 * The joining is a pure function (`buildTuneUsage`) so it can be tested
 * without a database.
 */

import { unstable_cache } from 'next/cache'
import { isNotNull, sql } from 'drizzle-orm'
import { db } from '@/db'
import {
  psalmVersionHistoricalTunes,
  psalmVersionTunes,
  serviceItems,
  setItems,
  tunes,
} from '@/db/schema'
import { PRECENT_CACHE_TAG } from './tunes'

/** What references a tune. */
export type TuneUsageReference =
  | 'psalm'
  | 'recommended'
  | 'backup'
  | 'historical'
  | 'service'
  | 'set'

export type TuneUsage = {
  tuneId: number
  /** Recorded occasions on which the tune was sung (`service_items` rows). */
  serviceCount: number
  /** Precenting sets that chose it. */
  setCount: number
  /**
   * Every psalm-version link to the tune, whatever its flags. A row in
   * `psalm_version_tunes` is a link whether or not it is the recommended or
   * the backup tune.
   */
  psalmLinkCount: number
  /** Psalm versions that recommend it. */
  recommendedPsalmCount: number
  /** Psalm versions that name it as the backup tune. */
  backupPsalmCount: number
  /** Psalm versions that were historically sung to it. */
  historicalPsalmCount: number
  /** Every reference to it, by kind. Empty when nothing references it. */
  references: TuneUsageReference[]
  /** Whether anything references it at all. */
  referenced: boolean
}

export type TuneServiceCount = { tuneId: number; count: number }
export type TuneSetCount = { tuneId: number; count: number }
export type TuneLinkCount = {
  tuneId: number
  /** Every psalm-version link to the tune. */
  links: number
  recommended: number
  backup: number
  historical: number
}

export type TuneUsageCounts = {
  serviceCounts: TuneServiceCount[]
  setCounts: TuneSetCount[]
  linkCounts: TuneLinkCount[]
}

/**
 * Joins the three sets of counts into one figure per tune.
 *
 * A tune with nothing — no psalm link, no historical link, no service, no
 * set — is present with zero counts and no references. It is in the answer,
 * not missing from it: "nothing references this" is the thing the report of
 * unreferenced tunes is made of.
 */
export function buildTuneUsage(counts: TuneUsageCounts): Map<number, TuneUsage> {
  const usage = new Map<number, TuneUsage>()

  function entry(tuneId: number): TuneUsage {
    let existing = usage.get(tuneId)
    if (!existing) {
      existing = {
        tuneId,
        serviceCount: 0,
        setCount: 0,
        psalmLinkCount: 0,
        recommendedPsalmCount: 0,
        backupPsalmCount: 0,
        historicalPsalmCount: 0,
        references: [],
        referenced: false,
      }
      usage.set(tuneId, existing)
    }
    return existing
  }

  for (const row of counts.serviceCounts) {
    const item = entry(row.tuneId)
    item.serviceCount += row.count
    if (row.count > 0) item.references.push('service')
  }

  for (const row of counts.setCounts) {
    const item = entry(row.tuneId)
    item.setCount += row.count
    if (row.count > 0) item.references.push('set')
  }

  for (const row of counts.linkCounts) {
    const item = entry(row.tuneId)
    item.psalmLinkCount += row.links
    item.recommendedPsalmCount += row.recommended
    item.backupPsalmCount += row.backup
    item.historicalPsalmCount += row.historical
    if (row.links > 0) item.references.push('psalm')
    if (row.recommended > 0) item.references.push('recommended')
    if (row.backup > 0) item.references.push('backup')
    if (row.historical > 0) item.references.push('historical')
  }

  for (const item of usage.values()) {
    item.referenced = item.references.length > 0
  }

  return usage
}

/**
 * The usage of every tune, as a plain list.
 *
 * A list, not a Map: the cached wrapper below serialises what it returns,
 * and a Map does not survive that. The Map is built from this list, in
 * memory, by `fetchTuneUsage`.
 */
export function tuneUsageRows(usage: Map<number, TuneUsage>): TuneUsage[] {
  return [...usage.values()]
}

async function fetchTuneUsageRowsImpl(): Promise<TuneUsage[]> {
  const [serviceRows, setRows, linkRows, historicalRows] = await Promise.all([
    db
      .select({
        tuneId: serviceItems.tuneId,
        // A row in `service_items` is one recorded occasion on which the tune
        // was sung. The rows are counted rather than the events they point
        // at: 737 of the 921 rows that name a tune carry no `event_id` at
        // all, so counting distinct events would report 28 tunes the site
        // plainly records as sung as never sung.
        count: sql<number>`count(*)`,
      })
      .from(serviceItems)
      .where(isNotNull(serviceItems.tuneId))
      .groupBy(serviceItems.tuneId),
    db
      .select({
        tuneId: setItems.tuneId,
        count: sql<number>`count(distinct ${setItems.setId})`,
      })
      .from(setItems)
      .where(isNotNull(setItems.tuneId))
      .groupBy(setItems.tuneId),
    db
      .select({
        tuneId: psalmVersionTunes.tuneId,
        links: sql<number>`count(*)`,
        recommended: sql<number>`count(*) filter (where ${psalmVersionTunes.isPrimary})`,
        backup: sql<number>`count(*) filter (where ${psalmVersionTunes.isBackup})`,
      })
      .from(psalmVersionTunes)
      .groupBy(psalmVersionTunes.tuneId),
    db
      .select({
        tuneId: psalmVersionHistoricalTunes.tuneId,
        count: sql<number>`count(*)`,
      })
      .from(psalmVersionHistoricalTunes)
      .groupBy(psalmVersionHistoricalTunes.tuneId),
  ])

  const historicalByTune = new Map(historicalRows.map((r) => [r.tuneId, Number(r.count)]))

  return tuneUsageRows(
    buildTuneUsage({
      serviceCounts: serviceRows.flatMap((r) =>
        r.tuneId == null ? [] : [{ tuneId: r.tuneId, count: Number(r.count) }],
      ),
      setCounts: setRows.flatMap((r) =>
        r.tuneId == null ? [] : [{ tuneId: r.tuneId, count: Number(r.count) }],
      ),
      linkCounts: linkRows.map((r) => ({
        tuneId: r.tuneId,
        links: Number(r.links),
        recommended: Number(r.recommended),
        backup: Number(r.backup),
        historical: historicalByTune.get(r.tuneId) ?? 0,
      })),
    }),
  )
}

/**
 * The usage of every tune, cached.
 *
 * The cache holds a plain list — the cached wrapper serialises what it
 * returns, and a Map does not survive that — and the Map the callers use is
 * built from it in memory.
 */
export const fetchTuneUsageRows = unstable_cache(
  fetchTuneUsageRowsImpl,
  ['tunes:fetchTuneUsage'],
  { tags: [PRECENT_CACHE_TAG], revalidate: 86400 },
) as unknown as () => Promise<TuneUsage[]>

/**
 * The usage of every tune the site knows about.
 *
 * Read at build time, inside the same cached read the public pages use, so
 * the figures are those of the moment the page was built.
 */
export async function fetchTuneUsage(): Promise<Map<number, TuneUsage>> {
  const rows = await fetchTuneUsageRows()
  return new Map(rows.map((row) => [row.tuneId, row]))
}

/**
 * The usage of every tune, uncached — for a script, which has no request
 * context to cache in.
 */
export async function fetchTuneUsageUncached(): Promise<Map<number, TuneUsage>> {
  const rows = await fetchTuneUsageRowsImpl()
  return new Map(rows.map((row) => [row.tuneId, row]))
}

/** The usage of one tune, or a zeroed figure for a tune nothing references. */
export function usageForTune(
  usage: Map<number, TuneUsage>,
  tuneId: number,
): TuneUsage {
  return (
    usage.get(tuneId) ?? {
      tuneId,
      serviceCount: 0,
      setCount: 0,
      psalmLinkCount: 0,
      recommendedPsalmCount: 0,
      backupPsalmCount: 0,
      historicalPsalmCount: 0,
      references: [],
      referenced: false,
    }
  )
}

/** One tune in the report of the tunes nothing references. */
export type UnreferencedTune = {
  id: number
  name: string
  /** The counts that say so: no psalm link, no service, no set. */
  serviceCount: number
  setCount: number
  psalmLinkCount: number
  recommendedPsalmCount: number
  backupPsalmCount: number
  historicalPsalmCount: number
}

/**
 * The tunes nothing references: no psalm link (recommended or backup), no
 * historical link, and no service that sang them (design.md D7).
 *
 * The report is a report and not a deletion tool: nothing here removes a
 * tune, and the question it raises — is this tune part of the congregation's
 * psalter, or is it here because somebody uploaded a recording of it? — is
 * the operator's to answer.
 */
export function findUnreferencedTunes(
  allTunes: { id: number; name: string }[],
  usage: Map<number, TuneUsage>,
): UnreferencedTune[] {
  return allTunes
    .map((tune) => {
      const figures = usageForTune(usage, tune.id)
      return {
        id: tune.id,
        name: tune.name,
        serviceCount: figures.serviceCount,
        setCount: figures.setCount,
        psalmLinkCount: figures.psalmLinkCount,
        recommendedPsalmCount: figures.recommendedPsalmCount,
        backupPsalmCount: figures.backupPsalmCount,
        historicalPsalmCount: figures.historicalPsalmCount,
      }
    })
    .filter(
      (tune) =>
        tune.psalmLinkCount === 0 &&
        tune.historicalPsalmCount === 0 &&
        tune.serviceCount === 0,
    )
}

/** Every tune the site holds, with its id and name. */
export async function fetchAllTuneNames(): Promise<{ id: number; name: string }[]> {
  const rows = await db
    .select({ id: tunes.id, name: tunes.name })
    .from(tunes)
    .orderBy(tunes.name)
  return rows
}

/** The tunes that nothing references, with the counts that say so. */
export async function fetchUnreferencedTunesUncached(): Promise<UnreferencedTune[]> {
  const [allTunes, usage] = await Promise.all([
    fetchAllTuneNames(),
    fetchTuneUsageUncached(),
  ])
  return findUnreferencedTunes(allTunes, usage)
}
/** The tunes that nothing references, with the counts that say so. */
export async function fetchUnreferencedTunes(): Promise<UnreferencedTune[]> {
  const [allTunes, usage] = await Promise.all([fetchAllTuneNames(), fetchTuneUsage()])
  return findUnreferencedTunes(allTunes, usage)
}
