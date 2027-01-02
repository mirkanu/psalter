/**
 * reader-library — the reads and writes over a reader's own things.
 *
 * Four kinds of thing, each owned by one reader:
 *
 *   - a favourite: a psalm versification, or a tune;
 *   - a note: a psalm versification, or a tune;
 *   - their own tune for a psalm versification;
 *   - their preferences.
 *
 * Every read and every write is scoped to the reader's own id. There is no
 * function here that takes a reader's id from the caller as a *subject* —
 * the id is always the owner — so a reader cannot reach another reader's
 * library by asking for it.
 *
 * The tables are created on demand by `ensureReaderLibraryTables`, because
 * the deploy path does not push the schema.
 */

import { and, asc, eq, inArray } from 'drizzle-orm'
import { db } from '@/db'
import {
  psalmVersions,
  psalms,
  readerFavourites,
  readerNotes,
  readerPsalmTunes,
  readerSettings,
  tunes,
} from '@/db/schema'
import { deriveVersionSlug, stripStar } from '@/lib/psalm-slugs'
import { tuneNameToSlug } from '@/lib/tune-slug'
import {
  isFirstVersionLabel,
  isSecondVersionLabel,
} from '@/lib/canonical-psalm-version'

/** What a favourite or a note is about. */
export type ReaderTargetKind = 'psalm' | 'tune'

/** The reader's settings, with the defaults for a reader who has none. */
export interface ReaderSettings {
  preferOwnTune: boolean
  seenTuneChangeHint: boolean
  seenOpenModal: boolean
}

export const DEFAULT_READER_SETTINGS: ReaderSettings = {
  preferOwnTune: false,
  seenTuneChangeHint: false,
  seenOpenModal: false,
}

// ─── Favourites ───────────────────────────────────────────────────────────────

/** Marks a psalm versification or a tune as the reader's favourite. */
export async function markFavourite(
  userId: string,
  kind: ReaderTargetKind,
  targetId: number,
): Promise<void> {
  await db
    .insert(readerFavourites)
    .values({ userId, kind, targetId })
    .onConflictDoNothing()
}

/** Removes a favourite. A favourite that is not there is not an error. */
export async function unmarkFavourite(
  userId: string,
  kind: ReaderTargetKind,
  targetId: number,
): Promise<void> {
  await db
    .delete(readerFavourites)
    .where(
      and(
        eq(readerFavourites.userId, userId),
        eq(readerFavourites.kind, kind),
        eq(readerFavourites.targetId, targetId),
      ),
    )
}

/** Whether one thing is the reader's favourite. */
export async function isFavourite(
  userId: string,
  kind: ReaderTargetKind,
  targetId: number,
): Promise<boolean> {
  const rows = await db
    .select({ targetId: readerFavourites.targetId })
    .from(readerFavourites)
    .where(
      and(
        eq(readerFavourites.userId, userId),
        eq(readerFavourites.kind, kind),
        eq(readerFavourites.targetId, targetId),
      ),
    )
    .limit(1)
  return rows.length > 0
}

/** Whether a psalm versification is the reader's favourite. */
export function isPsalmFavourite(userId: string, psalmVersionId: number | null) {
  return psalmVersionId == null ? Promise.resolve(false) : isFavourite(userId, 'psalm', psalmVersionId)
}

/** Whether a tune is the reader's favourite. */
export function isTuneFavourite(userId: string, tuneId: number | null) {
  return tuneId == null ? Promise.resolve(false) : isFavourite(userId, 'tune', tuneId)
}

// ─── Notes ───────────────────────────────────────────────────────────────────

/**
 * Keeps a note. A note of no text is a deleted note, so the row is removed
 * rather than kept empty.
 */
export async function saveNote(
  userId: string,
  kind: ReaderTargetKind,
  targetId: number,
  body: string,
): Promise<void> {
  const trimmed = body.trim()
  if (!trimmed) {
    await deleteNote(userId, kind, targetId)
    return
  }
  await db
    .insert(readerNotes)
    .values({ userId, kind, targetId, body: trimmed })
    .onConflictDoUpdate({
      target: [readerNotes.userId, readerNotes.kind, readerNotes.targetId],
      set: { body: trimmed, updatedAt: new Date() },
    })
}

/** Removes a note. A note that is not there is not an error. */
export async function deleteNote(
  userId: string,
  kind: ReaderTargetKind,
  targetId: number,
): Promise<void> {
  await db
    .delete(readerNotes)
    .where(
      and(
        eq(readerNotes.userId, userId),
        eq(readerNotes.kind, kind),
        eq(readerNotes.targetId, targetId),
      ),
    )
}

/** The reader's note on one thing, or null when there is none. */
export async function fetchNote(
  userId: string,
  kind: ReaderTargetKind,
  targetId: number,
): Promise<string | null> {
  const rows = await db
    .select({ body: readerNotes.body })
    .from(readerNotes)
    .where(
      and(
        eq(readerNotes.userId, userId),
        eq(readerNotes.kind, kind),
        eq(readerNotes.targetId, targetId),
      ),
    )
    .limit(1)
  return rows[0]?.body ?? null
}

// ─── Their own tune for a psalm ──────────────────────────────────────────────

/**
 * Keeps a tune for a psalm versification. Keeping another tune for the same
 * versification replaces the old one.
 */
export async function savePsalmTune(
  userId: string,
  psalmVersionId: number,
  tuneId: number,
): Promise<void> {
  const now = new Date()
  await db
    .insert(readerPsalmTunes)
    .values({ userId, psalmVersionId, tuneId, createdAt: now, updatedAt: now })
    .onConflictDoUpdate({
      target: [readerPsalmTunes.userId, readerPsalmTunes.psalmVersionId],
      set: { tuneId, updatedAt: now },
    })
}

/** Stops keeping a tune for a psalm versification. */
export async function clearPsalmTune(userId: string, psalmVersionId: number): Promise<void> {
  await db
    .delete(readerPsalmTunes)
    .where(
      and(
        eq(readerPsalmTunes.userId, userId),
        eq(readerPsalmTunes.psalmVersionId, psalmVersionId),
      ),
    )
}

/** The tune the reader keeps for a psalm versification, or null. */
export async function fetchPsalmTune(
  userId: string,
  psalmVersionId: number,
): Promise<number | null> {
  const rows = await db
    .select({ tuneId: readerPsalmTunes.tuneId })
    .from(readerPsalmTunes)
    .where(
      and(
        eq(readerPsalmTunes.userId, userId),
        eq(readerPsalmTunes.psalmVersionId, psalmVersionId),
      ),
    )
    .limit(1)
  return rows[0]?.tuneId ?? null
}

/**
 * The tune the reader keeps for a psalm versification, with its name.
 *
 * The name is needed by the tune picker, which marks the reader's own tune
 * as such — a bare id would not be enough to label it.
 */
export async function fetchPsalmTuneWithName(
  userId: string,
  psalmVersionId: number,
): Promise<{ tuneId: number; tuneName: string } | null> {
  const rows = await db
    .select({ tuneId: readerPsalmTunes.tuneId, tuneName: tunes.name })
    .from(readerPsalmTunes)
    .innerJoin(tunes, eq(tunes.id, readerPsalmTunes.tuneId))
    .where(
      and(
        eq(readerPsalmTunes.userId, userId),
        eq(readerPsalmTunes.psalmVersionId, psalmVersionId),
      ),
    )
    .limit(1)
  const row = rows[0]
  return row ? { tuneId: row.tuneId, tuneName: row.tuneName } : null
}

// ─── Settings ────────────────────────────────────────────────────────────────

/** The reader's settings, with the defaults for a reader who has none. */
export async function fetchReaderSettings(userId: string): Promise<ReaderSettings> {
  const rows = await db
    .select({
      preferOwnTune: readerSettings.preferOwnTune,
      seenTuneChangeHint: readerSettings.seenTuneChangeHint,
      seenOpenModal: readerSettings.seenOpenModal,
    })
    .from(readerSettings)
    .where(eq(readerSettings.userId, userId))
    .limit(1)
  return rows[0] ?? DEFAULT_READER_SETTINGS
}

/** The changes a reader may make to their settings. */
export type ReaderSettingsPatch = Partial<ReaderSettings>

/**
 * Writes the reader's settings. Only the fields named are changed; the
 * rest keep their values.
 */
export async function saveReaderSettings(
  userId: string,
  patch: ReaderSettingsPatch,
): Promise<ReaderSettings> {
  const current = await fetchReaderSettings(userId)
  const next: ReaderSettings = {
    preferOwnTune: patch.preferOwnTune ?? current.preferOwnTune,
    seenTuneChangeHint: patch.seenTuneChangeHint ?? current.seenTuneChangeHint,
    seenOpenModal: patch.seenOpenModal ?? current.seenOpenModal,
  }
  await db
    .insert(readerSettings)
    .values({ userId, ...next })
    .onConflictDoUpdate({
      target: readerSettings.userId,
      set: { ...next, updatedAt: new Date() },
    })
  return next
}

// ─── The marks on the psalm listing ──────────────────────────────────────────

/**
 * The reader's marks on the psalm versifications, as three lists of ids.
 *
 * Issue #339: the psalm listing shows the reader's own marks — the heart,
 * the note and the tune — and the listing is statically rendered and
 * edge-cached, so the marks are fetched in the browser. Only the ids are
 * wanted there: the listing's tiles carry the versification's id already,
 * and nothing about the reader may be in the page's HTML.
 */
export interface ReaderMarks {
  /** The psalm versifications the reader has marked as favourites. */
  favourites: number[]
  /** The psalm versifications the reader has written a note about. */
  notes: number[]
  /** The psalm versifications the reader keeps a tune of their own for. */
  ownTunes: number[]
}

/**
 * The reader's marks, as three lists of psalm versification ids.
 *
 * Scoped to the reader's own id, like every other read in this file: the
 * id is always the owner.
 */
export async function fetchReaderMarks(userId: string): Promise<ReaderMarks> {
  const [favouriteRows, noteRows, pairingRows] = await Promise.all([
    db
      .select({ targetId: readerFavourites.targetId })
      .from(readerFavourites)
      .where(and(eq(readerFavourites.userId, userId), eq(readerFavourites.kind, 'psalm'))),
    db
      .select({ targetId: readerNotes.targetId })
      .from(readerNotes)
      .where(and(eq(readerNotes.userId, userId), eq(readerNotes.kind, 'psalm'))),
    db
      .select({ psalmVersionId: readerPsalmTunes.psalmVersionId })
      .from(readerPsalmTunes)
      .where(eq(readerPsalmTunes.userId, userId)),
  ])

  return {
    favourites: favouriteRows.map((row) => row.targetId),
    notes: noteRows.map((row) => row.targetId),
    ownTunes: pairingRows.map((row) => row.psalmVersionId),
  }
}

// ─── The whole library ───────────────────────────────────────────────────────

/** A psalm the reader has marked, with the address it can be read at. */
export interface LibraryPsalm {
  psalmVersionId: number
  psalmId: number
  slug: string
  displayLabel: string
  title: string | null
}

/** A tune the reader has marked. */
export interface LibraryTune {
  tuneId: number
  name: string
  slug: string
}

/** A note the reader has written. */
export interface LibraryNote {
  kind: ReaderTargetKind
  targetId: number
  body: string
  updatedAt: Date
  /** The thing the note is about, as the library shows it. */
  label: string
  href: string
}

/** A pairing the reader keeps. */
export interface LibraryPairing {
  psalmVersionId: number
  psalmId: number
  slug: string
  displayLabel: string
  title: string | null
  tuneId: number
  tuneName: string
  tuneSlug: string
}

export interface ReaderLibrary {
  psalms: LibraryPsalm[]
  tunes: LibraryTune[]
  notes: LibraryNote[]
  pairings: LibraryPairing[]
}

/**
 * The reader's whole library: what they have marked, what they have
 * written, and what they keep.
 *
 * The psalms and tunes are joined to their own tables so that the page can
 * link to them and name them without a second round of lookups.
 */
export async function fetchReaderLibrary(userId: string): Promise<ReaderLibrary> {
  const [favouriteRows, noteRows, pairingRows] = await Promise.all([
    db
      .select({
        kind: readerFavourites.kind,
        targetId: readerFavourites.targetId,
        createdAt: readerFavourites.createdAt,
      })
      .from(readerFavourites)
      .where(eq(readerFavourites.userId, userId))
      .orderBy(asc(readerFavourites.createdAt)),
    db
      .select({
        kind: readerNotes.kind,
        targetId: readerNotes.targetId,
        body: readerNotes.body,
        updatedAt: readerNotes.updatedAt,
      })
      .from(readerNotes)
      .where(eq(readerNotes.userId, userId))
      .orderBy(asc(readerNotes.updatedAt)),
    db
      .select({
        psalmVersionId: readerPsalmTunes.psalmVersionId,
        tuneId: readerPsalmTunes.tuneId,
        psalmId: psalmVersions.psalmId,
        psalterNumber: psalmVersions.psalterNumber,
        versionLabel: psalmVersions.versionLabel,
        bibleTitle: psalms.bibleTitle,
        tuneName: tunes.name,
      })
      .from(readerPsalmTunes)
      .innerJoin(psalmVersions, eq(psalmVersions.id, readerPsalmTunes.psalmVersionId))
      .innerJoin(psalms, eq(psalms.id, psalmVersions.psalmId))
      .innerJoin(tunes, eq(tunes.id, readerPsalmTunes.tuneId))
      .where(eq(readerPsalmTunes.userId, userId))
      .orderBy(asc(psalms.id)),
  ])

  const psalmIds = favouriteRows
    .filter((r) => r.kind === 'psalm')
    .map((r) => r.targetId)
  const tuneIds = favouriteRows
    .filter((r) => r.kind === 'tune')
    .map((r) => r.targetId)

  const [psalmRows, tuneRows] = await Promise.all([
    psalmIds.length
      ? db
          .select({
            psalmVersionId: psalmVersions.id,
            psalmId: psalmVersions.psalmId,
            psalterNumber: psalmVersions.psalterNumber,
            versionLabel: psalmVersions.versionLabel,
            bibleTitle: psalms.bibleTitle,
          })
          .from(psalmVersions)
          .innerJoin(psalms, eq(psalms.id, psalmVersions.psalmId))
          .where(inArray(psalmVersions.id, psalmIds))
      : Promise.resolve([]),
    tuneIds.length
      ? db
          .select({ tuneId: tunes.id, name: tunes.name })
          .from(tunes)
          .where(inArray(tunes.id, tuneIds))
      : Promise.resolve([]),
  ])

  const psalmById = new Map(psalmRows.map((r) => [r.psalmVersionId, r]))
  const tuneById = new Map(tuneRows.map((r) => [r.tuneId, r]))

  const psalms_: LibraryPsalm[] = []
  for (const id of psalmIds) {
    const row = psalmById.get(id)
    if (!row) continue
    psalms_.push({
      psalmVersionId: row.psalmVersionId,
      psalmId: row.psalmId ?? 0,
      slug: psalmSlug(row.psalmId ?? 0, row.psalterNumber, labelIsMultiVersion(row.psalterNumber)),
      displayLabel: row.psalterNumber ?? String(row.psalmId ?? ''),
      title: row.bibleTitle ?? null,
    })
  }

  const tunes_: LibraryTune[] = []
  for (const id of tuneIds) {
    const row = tuneById.get(id)
    if (!row) continue
    tunes_.push({ tuneId: row.tuneId, name: row.name, slug: tuneSlugFor(row.name) })
  }

  const notes: LibraryNote[] = []
  for (const row of noteRows) {
    if (row.kind === 'psalm') {
      const psalm = psalmById.get(row.targetId)
      if (!psalm) continue
      notes.push({
        kind: 'psalm',
        targetId: row.targetId,
        body: row.body,
        updatedAt: row.updatedAt,
        label: psalm.psalterNumber ?? `Psalm ${psalm.psalmId}`,
        href: `/psalms/${psalmSlug(psalm.psalmId ?? 0, psalm.psalterNumber, labelIsMultiVersion(psalm.psalterNumber))}`,
      })
    } else {
      const tune = tuneById.get(row.targetId)
      if (!tune) continue
      notes.push({
        kind: 'tune',
        targetId: row.targetId,
        body: row.body,
        updatedAt: row.updatedAt,
        label: tune.name,
        href: `/tunes/${tuneSlugFor(tune.name)}`,
      })
    }
  }

  const pairings: LibraryPairing[] = pairingRows.map((row) => ({
    psalmVersionId: row.psalmVersionId,
    psalmId: row.psalmId ?? 0,
    slug: psalmSlug(row.psalmId ?? 0, row.psalterNumber, labelIsMultiVersion(row.psalterNumber)),
    displayLabel: row.psalterNumber ?? String(row.psalmId ?? ''),
    title: row.bibleTitle ?? null,
    tuneId: row.tuneId,
    tuneName: row.tuneName,
    tuneSlug: tuneSlugFor(row.tuneName),
  }))

  return { psalms: psalms_, tunes: tunes_, notes, pairings }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

/**
 * The address of a psalm versification.
 *
 * The site's own rule, from `src/lib/psalm-slugs.ts`: a psalm with two
 * versifications is addressed by its letter ("45a"), one with only one is
 * addressed by its number ("45"), and Psalm 119's sections are addressed by
 * their range ("119-1-8").
 */
function psalmSlug(
  psalmId: number,
  psalterNumber: string | null,
  isMultiVersion: boolean,
): string {
  return stripStar(deriveVersionSlug(psalmId, psalterNumber, isMultiVersion))
}

/** The address of a tune. */
function tuneSlugFor(name: string): string {
  return tuneNameToSlug(name)
}

/**
 * Whether a psalm has more than one versification, which is what decides
 * whether its address carries a letter.
 *
 * The question is asked of the label itself: the site's own rule is that a
 * label saying "First Version" or "Second Version" means the psalm has
 * two. See `src/lib/canonical-psalm-version.ts`.
 */
function labelIsMultiVersion(psalterNumber: string | null): boolean {
  const pn = psalterNumber ?? ''
  return (
    isFirstVersionLabel(pn) ||
    isSecondVersionLabel(pn) ||
    /\d+:\d+/.test(pn)
  )
}
