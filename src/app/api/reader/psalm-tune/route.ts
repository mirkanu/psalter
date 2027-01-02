// The reader's own tune for a psalm versification — issue #325.
//
// One pairing per versification per reader. Keeping another tune for the
// same versification replaces the old one; sending no tune at all stops
// keeping one.
//
// The path is under `/api/reader/`, which contains none of the substrings
// the `cprc.co.uk` zone's cache rules match on.

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { getSessionOr401 } from '@/lib/precent-auth'
import { ensureReaderLibraryTables } from '@/lib/reader-library-schema'
import { clearPsalmTune, fetchPsalmTune, savePsalmTune } from '@/db/queries/reader-library'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/** Twenty writes a minute from one address. */
const WRITE_LIMIT = 20
const WRITE_WINDOW_MS = 60 * 1000

export async function POST(req: Request) {
  const { session, res } = await getSessionOr401()
  if (res) return res

  const ip = getClientIp(req)
  const limit = checkRateLimit(`reader-write:${ip}`, {
    limit: WRITE_LIMIT,
    windowMs: WRITE_WINDOW_MS,
  })
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please slow down.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(limit.retryAfterSeconds),
          'Cache-Control': 'private, no-store',
        },
      },
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    return NextResponse.json(
      { error: 'invalid JSON body' },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    )
  }

  const psalmVersionId = body.psalmVersionId
  if (
    typeof psalmVersionId !== 'number' ||
    !Number.isInteger(psalmVersionId) ||
    psalmVersionId < 1
  ) {
    return NextResponse.json(
      { error: 'psalmVersionId must be a whole number' },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    )
  }

  await ensureReaderLibraryTables(db)

  // A null tune means "stop keeping one".
  const tuneId = body.tuneId
  if (tuneId === null || tuneId === undefined) {
    await clearPsalmTune(session.user.id, psalmVersionId)
    return NextResponse.json(
      { psalmVersionId, tuneId: null },
      { headers: { 'Cache-Control': 'private, no-store' } },
    )
  }

  if (typeof tuneId !== 'number' || !Number.isInteger(tuneId) || tuneId < 1) {
    return NextResponse.json(
      { error: 'tuneId must be a whole number' },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    )
  }

  await savePsalmTune(session.user.id, psalmVersionId, tuneId)
  const saved = await fetchPsalmTune(session.user.id, psalmVersionId)

  return NextResponse.json(
    { psalmVersionId, tuneId: saved },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
