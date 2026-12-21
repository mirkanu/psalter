import { NextResponse } from 'next/server'
import { and, eq } from 'drizzle-orm'
import { db } from '@/db'
import { psalmVersions, psalms, tuneFitFeedback, tunes } from '@/db/schema'
import { getClientIp, checkRateLimit } from '@/lib/rate-limit'
import { ensureTuneFitFeedbackTable } from '@/lib/tune-fit-feedback-schema'
import { sendTuneFitFeedbackNotification } from '@/lib/tune-fit-feedback-email'

export const dynamic = 'force-dynamic'

const MAX_NOTE = 2000

/**
 * 5 reports per minute per IP. A person reporting a tune fits once or twice;
 * 5 leaves room for a genuine correction while capping a script at 5
 * reports (and 5 emails) per minute.
 */
export const TUNE_FIT_FEEDBACK_RATE_LIMIT = 5
export const TUNE_FIT_FEEDBACK_RATE_WINDOW_MS = 60_000

/**
 * POST /api/tune-fit-feedback — "this tune does not fit this psalm".
 *
 * Unauthenticated: a visitor with no account is exactly the person who knows
 * whether a tune fits a psalm. The reports are validated against the psalms
 * and tunes the site holds, and the endpoint is rate-limited, so the store
 * cannot be filled by a script.
 *
 * Every report that is recorded is ALSO emailed to the operator — the one
 * address the site's other operator mail uses (`PSALTER_FEEDBACK_TO_ADDRESS`,
 * `manuelkuhs@gmail.com` by default), and to nobody else — so that a report
 * is acted on rather than filed. The email goes out after the report is
 * stored, and a mail failure never loses the report.
 */
export async function POST(req: Request) {
  const ip = getClientIp(req)
  const limit = checkRateLimit(`tune-fit-feedback:${ip}`, {
    limit: TUNE_FIT_FEEDBACK_RATE_LIMIT,
    windowMs: TUNE_FIT_FEEDBACK_RATE_WINDOW_MS,
  })
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'too many requests', retryAfterSeconds: limit.retryAfterSeconds },
      { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } },
    )
  }

  let body: Record<string, unknown>
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'invalid JSON body' }, { status: 400 })
  }

  const psalmId = typeof body.psalmId === 'number' ? body.psalmId : null
  const tuneId = typeof body.tuneId === 'number' ? body.tuneId : null
  const psalmVersionId =
    typeof body.psalmVersionId === 'number' ? body.psalmVersionId : null

  if (psalmId == null || !Number.isFinite(psalmId)) {
    return NextResponse.json({ error: 'psalmId is required' }, { status: 400 })
  }
  if (tuneId == null || !Number.isFinite(tuneId)) {
    return NextResponse.json({ error: 'tuneId is required' }, { status: 400 })
  }

  const noteRaw = typeof body.note === 'string' ? body.note.trim() : ''
  if (noteRaw.length > MAX_NOTE) {
    return NextResponse.json({ error: 'note too long' }, { status: 400 })
  }
  const note = noteRaw || null

  const source = body.source === 'precentor' ? 'precentor' : 'visitor'

  // The psalm and the tune must be ones the site holds.
  const [psalmRow, tuneRow] = await Promise.all([
    db.select({ id: psalms.id }).from(psalms).where(eq(psalms.id, psalmId)).limit(1),
    db.select({ id: tunes.id, name: tunes.name }).from(tunes).where(eq(tunes.id, tuneId)).limit(1),
  ])
  if (psalmRow.length === 0) {
    return NextResponse.json({ error: 'unknown psalm' }, { status: 400 })
  }
  if (tuneRow.length === 0) {
    return NextResponse.json({ error: 'unknown tune' }, { status: 400 })
  }

  // A named psalm version must belong to the psalm the report is about.
  if (psalmVersionId != null) {
    const versionRows = await db
      .select({ id: psalmVersions.id })
      .from(psalmVersions)
      .where(and(eq(psalmVersions.id, psalmVersionId), eq(psalmVersions.psalmId, psalmId)))
      .limit(1)
    if (versionRows.length === 0) {
      return NextResponse.json(
        { error: 'that psalm version does not belong to this psalm' },
        { status: 400 },
      )
    }
  }

  const psalmLabel = `Psalm ${psalmId}`

  try {
    await ensureTuneFitFeedbackTable(db)
    await db.insert(tuneFitFeedback).values({
      psalmId,
      psalmVersionId,
      tuneId,
      note,
      source,
    })
  } catch (err) {
    console.error('[tune-fit-feedback] DB insert failed:', err)
    return NextResponse.json({ error: 'internal error' }, { status: 500 })
  }

  void sendTuneFitFeedbackNotification({
    psalmLabel,
    tuneName: tuneRow[0].name ?? `Tune ${tuneId}`,
    note,
    source,
    submittedAt: new Date(),
  }).catch((err) => console.error('[tune-fit-feedback] notification email threw:', err))

  return NextResponse.json({ ok: true })
}
