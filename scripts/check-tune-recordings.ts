/**
 * check-tune-recordings — is every tune's recording URL actually playable?
 *
 * A tune's recording is a SoundCloud URL. The site embeds it and never
 * checks it, so a deleted track leaves the visitor with a player that says
 * "You have not provided a valid SoundCloud URL" (issues #32, #122).
 *
 * This script checks every recording URL against SoundCloud's public oEmbed
 * endpoint and reports:
 *
 *   - DEAD      — the track no longer resolves. Whether the repository
 *                 already handles it (a replacement, or recorded as
 *                 unusable) or needs an entry.
 *   - MISFILED  — the track resolves, but to a recording of another piece.
 *   - DRIFT     — a recorded replacement that no longer resolves, or a
 *                 recorded unusable URL that now works.
 *   - HYGIENE   — a `youtube_url` that is not a YouTube URL.
 *
 * It writes nothing: it is a report, and the record it compares against is
 * `src/lib/recording-health.ts`.
 *
 * Usage:
 *   npx tsx scripts/check-tune-recordings.ts            # report
 *   npx tsx scripts/check-tune-recordings.ts --json     # machine-readable
 *
 * Exit code is 1 when there is something to act on, so it can be run in CI.
 */

import { db } from '../src/db'
import { tunes } from '../src/db/schema'
import { checkSoundcloudUrl } from '../src/lib/soundcloud-urls'
import {
  canonicalRecordingUrl,
  recordedRecordingEntries,
  resolveRecordingUrl,
} from '../src/lib/recording-health'

const CONCURRENCY = 6

interface TuneRow {
  id: number
  name: string
  soundcloudUrl: string | null
  youtubeUrl: string | null
}

async function main() {
  const asJson = process.argv.includes('--json')
  const rows = (await db
    .select({
      id: tunes.id,
      name: tunes.name,
      soundcloudUrl: tunes.soundcloudUrl,
      youtubeUrl: tunes.youtubeUrl,
    })
    .from(tunes)
    .orderBy(tunes.id)) as TuneRow[]

  const withUrl = rows.filter((r) => !!r.soundcloudUrl && r.soundcloudUrl.startsWith('http'))
  console.error(`checking ${withUrl.length} tune recording URLs…`)

  const results: {
    tune: TuneRow
    url: string
    ok: boolean
    status: number
    title: string | null
    mismatched: boolean
  }[] = []

  for (let i = 0; i < withUrl.length; i += CONCURRENCY) {
    const batch = withUrl.slice(i, i + CONCURRENCY)
    results.push(
      ...(await Promise.all(
        batch.map(async (r) => {
          const check = await checkSoundcloudUrl(r.name, r.soundcloudUrl!)
          return { tune: r, url: r.soundcloudUrl!, ...check }
        }),
      )),
    )
    console.error(`  ${results.length}/${withUrl.length}`)
  }

  const recorded = recordedRecordingEntries()
  const replacementByKey = new Map(recorded.replacements.map((r) => [r.deadUrl, r]))
  const unusableByKey = new Map(recorded.unusable.map((u) => [u.url, u]))

  const dead = results.filter((r) => !r.ok)
  const misfiled = results.filter((r) => r.ok && r.mismatched)
  const hygiene = rows.filter(
    (r) => !!r.youtubeUrl && !r.youtubeUrl.includes('youtube.com') && !r.youtubeUrl.includes('youtu.be'),
  )

  // Drift: the recorded replacements and unusable entries, checked against
  // SoundCloud themselves.
  const drift: { url: string; tune: string; problem: string }[] = []
  for (const r of recorded.replacements) {
    const check = await checkSoundcloudUrl(r.tune, r.liveUrl)
    if (!check.ok) {
      drift.push({ url: r.liveUrl, tune: r.tune, problem: 'the replacement no longer resolves' })
    } else if (check.mismatched) {
      // The replacement resolves, but to a recording of another piece — the
      // failure the catalogue is scanned for.
      drift.push({
        url: r.liveUrl,
        tune: r.tune,
        problem: `the replacement now points at another recording ("${check.title ?? 'no title'}")`,
      })
    }
  }
  for (const f of recorded.found) {
    const check = await checkSoundcloudUrl(f.tune, f.url)
    if (!check.ok) {
      drift.push({ url: f.url, tune: f.tune, problem: 'the recording found for this tune no longer resolves' })
    } else if (check.mismatched) {
      drift.push({
        url: f.url,
        tune: f.tune,
        problem: `the recording found for this tune now points at another recording ("${check.title ?? 'no title'}")`,
      })
    }
  }
  for (const u of recorded.unusable) {
    const check = await checkSoundcloudUrl(u.tune, u.url)
    // A recording that resolves to ANOTHER piece is still unusable — that is
    // why it is recorded. Only a recording that resolves to the tune's own
    // recording means the entry is stale.
    if (check.ok && !check.mismatched) {
      drift.push({
        url: u.url,
        tune: u.tune,
        problem: `the recording resolves now ("${check.title ?? 'no title'}") — reconsider the entry`,
      })
    }
  }

  const needsEntry = dead.filter((r) => {
    const key = canonicalRecordingUrl(r.url)
    return !replacementByKey.has(key) && !unusableByKey.has(key)
  })

  const report = {
    checked: results.length,
    dead: dead.map((r) => ({
      id: r.tune.id,
      name: r.tune.name,
      url: r.url,
      status: r.status,
      handled: (() => {
        const resolution = resolveRecordingUrl(r.url)
        return resolution.health
      })(),
    })),
    misfiled: misfiled.map((r) => ({ id: r.tune.id, name: r.tune.name, title: r.title, url: r.url })),
    needsEntry: needsEntry.map((r) => ({ id: r.tune.id, name: r.tune.name, url: r.url })),
    drift,
    hygiene: hygiene.map((r) => ({ id: r.id, name: r.name, youtubeUrl: r.youtubeUrl })),
  }

  if (asJson) {
    console.log(JSON.stringify(report, null, 2))
  } else {
    console.log(`\n${results.length} tune recording URLs checked.\n`)
    console.log(`DEAD (${dead.length}) — the track no longer resolves:`)
    for (const r of dead) {
      const resolution = resolveRecordingUrl(r.url)
      const handled =
        resolution.health === 'replaced'
          ? `replaced by ${resolution.url}`
          : resolution.health === 'unusable'
            ? `recorded as unusable — ${resolution.reason}`
            : 'NOT HANDLED — needs an entry'
      console.log(`  #${r.tune.id} ${r.tune.name} — ${r.status || 'timeout'} — ${handled}`)
    }
    console.log(`\nMISFILED (${misfiled.length}) — resolves, but to another piece:`)
    for (const r of misfiled) {
      const key = canonicalRecordingUrl(r.url)
      const recordedAlready = unusableByKey.has(key) ? ' — already recorded as unusable' : ' — NOT HANDLED'
      console.log(`  #${r.tune.id} ${r.tune.name} — "${r.title ?? ''}"${recordedAlready}`)
    }
    console.log(`\nDRIFT (${drift.length}) — the record no longer matches reality:`)
    for (const d of drift) console.log(`  ${d.tune} — ${d.problem} — ${d.url}`)
    console.log(`\nINFORMATIONAL (${hygiene.length}) — a youtube_url that is not a YouTube URL:`)
    for (const h of hygiene) console.log(`  #${h.id} ${h.name} — ${h.youtubeUrl}`)
  }

  // A misfiled recording that is already recorded as unusable is handled;
  // one that is not needs an entry.
  const unhandledMisfiled = misfiled.filter(
    (r) => !unusableByKey.has(canonicalRecordingUrl(r.url)),
  )
  const actionable = needsEntry.length + drift.length + unhandledMisfiled.length
  process.exit(actionable > 0 ? 1 : 0)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
