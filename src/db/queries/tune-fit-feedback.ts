/**
 * tune-fit-feedback — reading back the reports, grouped by the pair they are
 * about (issue #138).
 *
 * A report is a statement about a psalm-and-tune pair, and the value of
 * holding it that way is that the reports can be read as reports: how many
 * people have said this, and what they said. So the read here groups by
 * pair, counts the reports per pair, and orders the pairs so the one
 * reported most is seen first.
 *
 * The grouping is a pure function (`groupTuneFitFeedbackByPair`) so it can be
 * tested without a database; the query below it is the only part that
 * touches Postgres.
 */

import { desc, eq } from 'drizzle-orm'
import { db } from '@/db'
import { psalmVersions, psalms, tuneFitFeedback, tunes } from '@/db/schema'

export type TuneFitFeedbackRow = {
  id: number
  psalmId: number
  psalmVersionId: number | null
  /** The versification's own name, e.g. "10a" — for the operator's reading. */
  psalmVersionLabel: string | null
  tuneId: number
  note: string | null
  source: string
  createdAt: Date
  psalmName: string | null
  tuneName: string | null
}

/** One report, as shown within a pair. */
export type TuneFitFeedbackReport = {
  id: number
  note: string | null
  source: string
  createdAt: Date
  psalmVersionId: number | null
}

/** One psalm-and-tune pair, with every report made about it. */
export type TuneFitFeedbackPair = {
  psalmId: number
  tuneId: number
  psalmName: string
  tuneName: string
  /** How many reports this pair has. The count is the signal (design.md D4). */
  count: number
  /** The reports, newest first. */
  reports: TuneFitFeedbackReport[]
  /** The psalm versions named by the reports, if any. */
  psalmVersionIds: number[]
  /** The names of those versifications, e.g. "10a", for the operator's reading. */
  psalmVersionLabels: string[]
  /** When the newest report about this pair was made. */
  latestAt: Date
}

function pairKey(psalmId: number, tuneId: number): string {
  return `${psalmId}:${tuneId}`
}

/**
 * Groups reports by the psalm-and-tune pair they are about.
 *
 * - the pair reported most comes first, and pairs with the same count are
 *   ordered by the newest report among them;
 * - within a pair, the newest report comes first.
 *
 * The rows are expected newest-first (the query orders them so); the sort
 * below does not depend on that, so a caller that hands over rows in any
 * order gets the same answer.
 */
export function groupTuneFitFeedbackByPair(
  rows: TuneFitFeedbackRow[],
): TuneFitFeedbackPair[] {
  const byPair = new Map<string, TuneFitFeedbackPair>()

  for (const row of rows) {
    const key = pairKey(row.psalmId, row.tuneId)
    const existing = byPair.get(key)
    const report: TuneFitFeedbackReport = {
      id: row.id,
      note: row.note,
      source: row.source,
      createdAt: row.createdAt,
      psalmVersionId: row.psalmVersionId,
    }

    if (!existing) {
      byPair.set(key, {
        psalmId: row.psalmId,
        tuneId: row.tuneId,
        psalmName: row.psalmName ?? `Psalm ${row.psalmId}`,
        tuneName: row.tuneName ?? `Tune ${row.tuneId}`,
        count: 1,
        reports: [report],
        psalmVersionIds: row.psalmVersionId == null ? [] : [row.psalmVersionId],
        psalmVersionLabels: row.psalmVersionLabel ? [row.psalmVersionLabel] : [],
        latestAt: row.createdAt,
      })
      continue
    }

    existing.count += 1
    existing.reports.push(report)
    if (row.psalmVersionId != null && !existing.psalmVersionIds.includes(row.psalmVersionId)) {
      existing.psalmVersionIds.push(row.psalmVersionId)
    }
    if (row.psalmVersionLabel && !existing.psalmVersionLabels.includes(row.psalmVersionLabel)) {
      existing.psalmVersionLabels.push(row.psalmVersionLabel)
    }
    if (row.createdAt > existing.latestAt) existing.latestAt = row.createdAt
  }

  const pairs = [...byPair.values()]

  for (const pair of pairs) {
    pair.reports.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id)
    pair.psalmVersionIds.sort((a, b) => a - b)
    pair.psalmVersionLabels.sort()
  }

  pairs.sort(
    (a, b) =>
      b.count - a.count ||
      b.latestAt.getTime() - a.latestAt.getTime() ||
      a.psalmId - b.psalmId ||
      a.tuneId - b.tuneId,
  )

  return pairs
}

/**
 * Every report, newest first, with the psalm and tune named.
 *
 * The read is not cached: the admin page is a `force-dynamic` route and the
 * reports change as they are made.
 */
export async function fetchTuneFitFeedbackRows(): Promise<TuneFitFeedbackRow[]> {
  const rows = await db
    .select({
      id: tuneFitFeedback.id,
      psalmId: tuneFitFeedback.psalmId,
      psalmVersionId: tuneFitFeedback.psalmVersionId,
      psalmVersionLabel: psalmVersions.psalterNumber,
      tuneId: tuneFitFeedback.tuneId,
      note: tuneFitFeedback.note,
      source: tuneFitFeedback.source,
      createdAt: tuneFitFeedback.createdAt,
      psalmName: psalms.bibleTitle,
      tuneName: tunes.name,
    })
    .from(tuneFitFeedback)
    .leftJoin(psalms, eq(psalms.id, tuneFitFeedback.psalmId))
    .leftJoin(tunes, eq(tunes.id, tuneFitFeedback.tuneId))
    .leftJoin(psalmVersions, eq(psalmVersions.id, tuneFitFeedback.psalmVersionId))
    .orderBy(desc(tuneFitFeedback.createdAt), desc(tuneFitFeedback.id))

  return rows.map((row) => ({
    ...row,
    // The versification's name carries stray whitespace in the database.
    psalmVersionLabel: row.psalmVersionLabel?.trim() || null,
    createdAt: row.createdAt instanceof Date ? row.createdAt : new Date(row.createdAt),
  }))
}

/** Every report, grouped by the pair it is about. */
export async function fetchTuneFitFeedbackByPair(): Promise<TuneFitFeedbackPair[]> {
  return groupTuneFitFeedbackByPair(await fetchTuneFitFeedbackRows())
}
