/**
 * repair-tune-recordings — put the database's recording links back in order.
 *
 * A tune's recording is a SoundCloud URL in `tunes.soundcloud_url`. The
 * tracks get deleted, and the player then says "You have not provided a
 * valid SoundCloud URL" where the tune should be (issue #122).
 *
 * This script applies the record in `src/lib/recording-health.ts` to the
 * database:
 *
 *   - a deleted URL with a replacement gets the live recording of the same
 *     tune;
 *   - a deleted URL with no replacement is cleared, because there is no
 *     recording to point at;
 *   - a tune that holds no recording is given the recording that was found
 *     for it by searching SoundCloud;
 *   - a `youtube_url` that carries no information — the tune's own
 *     SoundCloud recording, or an address that names another tune — is
 *     cleared. An address nobody has judged is left alone: an address
 *     nobody has looked at is not an address nobody may discard.
 *
 * It matches on the URL's canonical form (without its share token), so a
 * track re-shared with a different token is recognised as the same track,
 * and it is idempotent: once the database holds the live URLs there is
 * nothing left to do.
 *
 * The old URLs are not lost: they are in the record in the repository, and
 * in the daily database backup.
 *
 * Usage:
 *   npx tsx scripts/repair-tune-recordings.ts             # report (default)
 *   npx tsx scripts/repair-tune-recordings.ts --apply     # write
 */

import { eq } from 'drizzle-orm'
import { db } from '../src/db'
import { tunes } from '../src/db/schema'
import {
  canonicalRecordingUrl,
  recordedRecordingEntries,
} from '../src/lib/recording-health'

async function main() {
  const apply = process.argv.includes('--apply')
  const { replacements, unusable, found, notRecordings } = recordedRecordingEntries()

  const rows = await db
    .select({
      id: tunes.id,
      name: tunes.name,
      url: tunes.soundcloudUrl,
      youtubeUrl: tunes.youtubeUrl,
    })
    .from(tunes)
    .orderBy(tunes.id)

  const byCanonical = new Map<string, { id: number; name: string }[]>()
  const clearedByName = new Map<string, { id: number; name: string }[]>()
  const byYoutubeCanonical = new Map<string, { id: number; name: string }[]>()
  for (const row of rows) {
    if (row.youtubeUrl) {
      const key = canonicalRecordingUrl(row.youtubeUrl)
      const list = byYoutubeCanonical.get(key) ?? []
      list.push({ id: row.id, name: row.name })
      byYoutubeCanonical.set(key, list)
    }
    if (!row.url) {
      // A row whose link was cleared in an earlier run: it can still be
      // given a recording that has since been found, so it is matched by
      // its tune name.
      const list = clearedByName.get(row.name) ?? []
      list.push({ id: row.id, name: row.name })
      clearedByName.set(row.name, list)
      continue
    }
    const key = canonicalRecordingUrl(row.url)
    const list = byCanonical.get(key) ?? []
    list.push({ id: row.id, name: row.name })
    byCanonical.set(key, list)
  }

  const changes: {
    id: number
    name: string
    column: 'soundcloud_url' | 'youtube_url'
    from: string
    to: string | null
    why: string
  }[] = []
  const changedIds = new Set<number>()

  for (const r of replacements) {
    // The row either still holds the dead link, or its link was cleared in
    // an earlier run and the recording has since been found.
    const targets = [
      ...(byCanonical.get(r.deadUrl) ?? []),
      ...(clearedByName.get(r.tune) ?? []),
    ]
    for (const tune of targets) {
      if (changedIds.has(tune.id)) continue
      changedIds.add(tune.id)
      changes.push({
        id: tune.id,
        name: tune.name,
        column: 'soundcloud_url',
        from: r.deadUrl,
        to: r.liveUrl,
        why: `replaced by ${r.liveUrl} — ${r.note}`,
      })
    }
  }

  // A tune that holds no recording — because it never had one, or because
  // its recording was deleted and nothing replaced it — is given the
  // recording that was found for it by searching SoundCloud.
  for (const f of found) {
    for (const tune of clearedByName.get(f.tune) ?? []) {
      if (changedIds.has(tune.id)) continue
      changedIds.add(tune.id)
      changes.push({
        id: tune.id,
        name: tune.name,
        column: 'soundcloud_url',
        from: '(no recording)',
        to: f.url,
        why: `given the recording found by searching — ${f.note}`,
      })
    }
  }

  for (const u of unusable) {
    for (const tune of byCanonical.get(u.url) ?? []) {
      void tune
      changes.push({
        id: tune.id,
        name: tune.name,
        column: 'soundcloud_url',
        from: u.url,
        to: null,
        why: `cleared — ${u.reason}`,
      })
    }
  }

  // A recording address that is not a recording of its tune, and that
  // carries no information at all, is cleared from the column it is in. A
  // video that no longer resolves, and a video of another piece, are cleared
  // too — the column should hold no link that is not a recording of the
  // tune. The addresses nobody has judged are left alone.
  for (const n of notRecordings) {
    if (n.disposition === 'unreviewed') continue
    for (const tune of byYoutubeCanonical.get(canonicalRecordingUrl(n.url)) ?? []) {
      changes.push({
        id: tune.id,
        name: tune.name,
        column: 'youtube_url',
        from: n.url,
        to: null,
        why: `cleared — ${n.reason}`,
      })
    }
  }

  if (changes.length === 0) {
    console.log('Nothing to repair: no recording link in the database is a known-dead one.')
    return
  }

  console.log(`${apply ? 'APPLYING' : 'WOULD CHANGE'} ${changes.length} recording link(s):\n`)
  for (const c of changes) {
    console.log(`  #${c.id} ${c.name} [${c.column}]`)
    console.log(`    from: ${c.from}`)
    console.log(`    to:   ${c.to ?? '(none — the recording does not exist)'}`)
    console.log(`    why:  ${c.why}\n`)
  }

  if (!apply) {
    console.log('This was a report. Run with --apply to write it.')
    return
  }

  for (const c of changes) {
    if (c.column === 'youtube_url') {
      await db.update(tunes).set({ youtubeUrl: c.to }).where(eq(tunes.id, c.id))
      continue
    }
    await db.update(tunes).set({ soundcloudUrl: c.to }).where(eq(tunes.id, c.id))
  }
  console.log(`${changes.length} recording link(s) written.`)
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
