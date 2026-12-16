import { NextResponse } from 'next/server'
import { db } from '@/db'
import { getClientIp, checkRateLimit } from '@/lib/rate-limit'
import { canonicalRecordingUrl } from '@/lib/recording-health'
import { SOUNDCLOUD_URL_PATTERN } from '@/lib/recording-check'
import { sendRecordingAlert } from '@/lib/recording-alert-email'
import {
  checkAndRecord,
  createRecordingHealthStore,
  findTuneForUrl,
  loadTuneRecordings,
} from '@/lib/recording-health-service'
import { ensureRecordingHealthTable } from '@/lib/recording-health-schema'

export const dynamic = 'force-dynamic'

/**
 * 60 checks per minute per IP. The answer is nearly always a table read;
 * this only caps a script.
 */
export const RECORDING_HEALTH_RATE_LIMIT = 60
export const RECORDING_HEALTH_RATE_WINDOW_MS = 60_000

const MAX_URL_LENGTH = 500
const MAX_PAGE_LENGTH = 200

export async function GET(req: Request) {
  const ip = getClientIp(req)
  const limit = checkRateLimit(`recording-health:${ip}`, {
    limit: RECORDING_HEALTH_RATE_LIMIT,
    windowMs: RECORDING_HEALTH_RATE_WINDOW_MS,
  })
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'too many requests', retryAfterSeconds: limit.retryAfterSeconds },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  const url = new URL(req.url)
  const rawUrl = (url.searchParams.get('url') ?? '').trim().slice(0, MAX_URL_LENGTH)
  const rawPage = (url.searchParams.get('page') ?? '').trim().slice(0, MAX_PAGE_LENGTH)

  if (!rawUrl || !SOUNDCLOUD_URL_PATTERN.test(rawUrl)) {
    return NextResponse.json({ error: 'a SoundCloud recording URL is required' }, { status: 400 })
  }

  const canonical = canonicalRecordingUrl(rawUrl)
  const store = createRecordingHealthStore(db as never)

  // The table is created on demand — the deploy path does not push the
  // schema — and the statement is idempotent.
  await ensureRecordingHealthTable(db as never)

  let tuneRows
  try {
    tuneRows = await loadTuneRecordings(db as never)
  } catch {
    // The site's own record is unreadable — the recording is shown as usual.
    // A failsafe must never be the reason a visitor cannot hear a tune.
    return NextResponse.json({ ok: true, status: 'ok', title: null, tune: null })
  }

  const tune = findTuneForUrl(tuneRows, canonical)
  if (!tune) {
    // Not a recording the site offers: not checked, and never reported.
    return NextResponse.json({ error: 'unknown recording' }, { status: 404 })
  }

  let outcome
  try {
    outcome = await checkAndRecord(store, canonical, rawUrl, tune)
  } catch {
    // The check could not be made: the player is shown anyway.
    return NextResponse.json({ ok: true, status: 'ok', title: null, tune: tune.name })
  }

  if (outcome.kind === 'dead' && outcome.claimed) {
    const sent = await sendRecordingAlert({
      tune: outcome.tune,
      url: rawUrl,
      page: rawPage || null,
      foundAt: new Date(),
    })
    if (!sent.ok) {
      // The claim is released, so a later visit can try again — a mail
      // outage must not swallow the report.
      await store.releaseNotification(canonical)
    }
  }

  return NextResponse.json({
    ok: outcome.kind === 'ok',
    status: outcome.kind === 'ok' ? 'ok' : 'dead',
    title: outcome.title,
    tune: outcome.tune,
  })
}
