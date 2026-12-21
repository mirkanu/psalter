/**
 * recording-health-service — the server side of the recording failsafe.
 *
 * The decisions live here so that they can be tested without a database:
 * the route supplies the store, and everything else — which recording this
 * is, whether it needs checking, whether the congregation has been told —
 * happens here.
 *
 * The rules:
 *
 *   - Only a recording the site itself offers is ever checked. The address
 *     has to be one the site's tune table holds, or one the repository's
 *     record knows. That keeps the endpoint from being a way to make the
 *     site fetch arbitrary addresses, and keeps the congregation from being
 *     emailed about recordings that are not theirs.
 *   - A recording is checked against the provider that holds it, and only
 *     when the site's record of it is missing or stale. A record younger
 *     than the TTL is the answer.
 *   - The congregation is told ONCE per recording. The claim is taken from
 *     the row itself, so two visitors arriving together produce one email.
 */

import { and, eq, isNotNull, isNull, or } from 'drizzle-orm'
import { recordingHealth, tunes } from '@/db/schema'
import { canonicalRecordingUrl, recordedRecordingEntries } from '@/lib/recording-health'
import { checkRecording, checkYoutubeRecording } from '@/lib/recording-check'
import {
  canonicalRecordingKey,
  type RecordingProvider,
} from '@/lib/recording-providers'

/** How long a check is trusted before it is made again. */
export const RECORDING_HEALTH_TTL_MS = 12 * 60 * 60 * 1000

export interface RecordingHealthRow {
  url: string
  tune: string | null
  status: string
  title: string | null
  /** Which provider the recording is on: 'soundcloud' or 'youtube'. */
  provider: string | null
  lastCheckedAt: Date
  notifiedAt: Date | null
}

/** The site's record of what it knows about each recording. */
export interface RecordingHealthStore {
  /** The row for one recording, if there is one. */
  get(url: string): Promise<RecordingHealthRow | null>
  /** Writes the row for one recording, keeping the notification claim. */
  put(row: {
    url: string
    tune: string | null
    status: 'ok' | 'dead'
    title: string | null
    provider: RecordingProvider | null
    lastCheckedAt: Date
  }): Promise<void>
  /**
   * Claims the right to notify about one recording.
   *
   * Returns true for exactly one caller — the first — and false for every
   * later one.
   */
  claimNotification(url: string, at: Date): Promise<boolean>
  /** Releases a claim, so a later visit can try again. */
  releaseNotification(url: string): Promise<void>
}

/** The tune table's rows that carry a recording. */
export interface TuneRecordingRow {
  id: number
  name: string | null
  /** The tune's SoundCloud recording. */
  url: string | null
  /** The tune's YouTube recording. */
  youtubeUrl: string | null
}

/** Builds a store over the site's database. */
export function createRecordingHealthStore(db: {
  select: (fields?: unknown) => {
    from: (table: unknown) => {
      where: (cond: unknown) => {
        limit: (n: number) => Promise<RecordingHealthRow[]>
      }
    }
  }
  insert: (table: unknown) => {
    values: (values: RecordingHealthRow) => {
      onConflictDoUpdate: (opts: {
        target: unknown
        set: Partial<RecordingHealthRow>
      }) => Promise<unknown>
    }
  }
  update: (table: unknown) => {
    set: (values: Partial<RecordingHealthRow>) => {
      where: (cond: unknown) => {
        returning: (cols: unknown) => Promise<{ url: string }[]>
      }
    }
  }
}): RecordingHealthStore {
  return {
    async get(url) {
      const rows = await db
        .select()
        .from(recordingHealth)
        .where(eq(recordingHealth.url, url))
        .limit(1)
      return rows[0] ?? null
    },
    async put(row) {
      await db
        .insert(recordingHealth)
        .values({
          url: row.url,
          tune: row.tune,
          status: row.status,
          title: row.title,
          provider: row.provider,
          lastCheckedAt: row.lastCheckedAt,
          notifiedAt: null,
        })
        .onConflictDoUpdate({
          target: recordingHealth.url,
          set: {
            tune: row.tune,
            status: row.status,
            title: row.title,
            provider: row.provider,
            lastCheckedAt: row.lastCheckedAt,
          },
        })
    },
    async claimNotification(url, at) {
      const claimed = await db
        .update(recordingHealth)
        .set({ notifiedAt: at })
        .where(and(eq(recordingHealth.url, url), isNull(recordingHealth.notifiedAt)))
        .returning({ url: recordingHealth.url })
      return claimed.length > 0
    },
    async releaseNotification(url) {
      await db
        .update(recordingHealth)
        .set({ notifiedAt: null })
        .where(eq(recordingHealth.url, url))
    },
  }
}

/** The tune table's rows that carry a recording. */
export async function loadTuneRecordings(db: {
  select: (fields?: unknown) => {
    from: (table: unknown) => {
      where: (cond: unknown) => Promise<TuneRecordingRow[]>
    }
  }
}): Promise<TuneRecordingRow[]> {
  const rows = await db
    .select({
      id: tunes.id,
      name: tunes.name,
      url: tunes.soundcloudUrl,
      youtubeUrl: tunes.youtubeUrl,
    })
    .from(tunes)
    .where(
      or(isNotNull(tunes.soundcloudUrl), isNotNull(tunes.youtubeUrl)),
    )
  return rows as unknown as TuneRecordingRow[]
}

/** Which tune is this recording, and which provider is it on? */
export interface FoundTuneRecording {
  id: number | null
  name: string | null
  provider: RecordingProvider
}

/**
 * Which tune is this recording?
 *
 * The site's tune table first, then the repository's record of what a tune
 * should offer (a replacement for a link the table still holds).
 *
 * The provider decides which column is compared: a YouTube recording is
 * matched against the tune's YouTube address, and a SoundCloud recording
 * against its SoundCloud one. A recording's identity is its canonical key —
 * the SoundCloud address without its share token, the YouTube video id —
 * because two addresses for the same track differ only by the token.
 */
export function findTuneForUrl(
  rows: TuneRecordingRow[],
  canonicalUrl: string,
  provider: RecordingProvider = 'soundcloud',
): FoundTuneRecording | null {
  for (const row of rows) {
    const address = provider === 'youtube' ? row.youtubeUrl : row.url
    if (!address) continue
    if (canonicalRecordingKey(provider, address) === canonicalUrl) {
      return { id: row.id, name: row.name, provider }
    }
  }

  if (provider === 'soundcloud') {
    const recorded = recordedRecordingEntries()
    for (const r of recorded.replacements) {
      if (canonicalRecordingUrl(r.liveUrl) === canonicalUrl) {
        return { id: null, name: r.tune, provider }
      }
    }
    for (const u of recorded.unusable) {
      if (canonicalRecordingUrl(u.url) === canonicalUrl) {
        return { id: null, name: u.tune, provider }
      }
    }
  }

  return null
}

export type HealthOutcome =
  /** The recording can play. */
  | { kind: 'ok'; title: string | null; tune: string | null; provider: RecordingProvider }
  /** The recording cannot play. */
  | {
      kind: 'dead'
      title: string | null
      tune: string | null
      claimed: boolean
      provider: RecordingProvider
    }

/**
 * Checks one recording and writes down what it found.
 *
 * `tuneRows` are the tune table's recorded URLs; `store` is the site's
 * record of what it has already checked. The provider the recording is on
 * decides which service is asked, and is written down with the result, so
 * that the alert can name it.
 */
export async function checkAndRecord(
  store: RecordingHealthStore,
  canonicalUrl: string,
  rawUrl: string,
  tune: { id: number | null; name: string | null; provider: RecordingProvider },
  now: Date = new Date(),
): Promise<HealthOutcome> {
  const row = await store.get(canonicalUrl)

  const fresh =
    row !== null && now.getTime() - new Date(row.lastCheckedAt).getTime() < RECORDING_HEALTH_TTL_MS

  if (fresh && row) {
    if (row.status === 'ok') {
      return { kind: 'ok', title: row.title, tune: row.tune, provider: tune.provider }
    }
    // The record says it is dead. The notification is claimed here too, so
    // a visit after a mail outage (which released the claim) can still
    // report it.
    const claimed = await store.claimNotification(canonicalUrl, now)
    return { kind: 'dead', title: row.title, tune: row.tune, claimed, provider: tune.provider }
  }

  const check =
    tune.provider === 'youtube'
      ? await checkYoutubeRecording(tune.name ?? '', rawUrl)
      : await checkRecording(tune.name ?? '', rawUrl)
  const status: 'ok' | 'dead' = check.ok ? 'ok' : 'dead'

  await store.put({
    url: canonicalUrl,
    tune: tune.name,
    status,
    title: check.title,
    provider: tune.provider,
    lastCheckedAt: now,
  })

  if (status === 'dead') {
    const claimed = await store.claimNotification(canonicalUrl, now)
    return { kind: 'dead', title: check.title, tune: tune.name, claimed, provider: tune.provider }
  }

  return { kind: 'ok', title: check.title, tune: tune.name, provider: tune.provider }
}
