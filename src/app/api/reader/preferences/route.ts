// The reader's preferences — issue #325.
//
// Three settings, and the answer to the question about how their psalms
// should open is one of them. Only the fields named in the body are
// changed.
//
// The path is under `/api/reader/`, which contains none of the substrings
// the `cprc.co.uk` zone's cache rules match on.

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { getSessionOr401 } from '@/lib/precent-auth'
import { ensureReaderLibraryTables } from '@/lib/reader-library-schema'
import { fetchReaderSettings, saveReaderSettings } from '@/db/queries/reader-library'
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

  const patch: {
    preferOwnTune?: boolean
    seenTuneChangeHint?: boolean
    seenOpenModal?: boolean
  } = {}

  for (const key of ['preferOwnTune', 'seenTuneChangeHint', 'seenOpenModal'] as const) {
    if (body[key] === undefined) continue
    if (typeof body[key] !== 'boolean') {
      return NextResponse.json(
        { error: `${key} must be true or false` },
        { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
      )
    }
    patch[key] = body[key]
  }

  await ensureReaderLibraryTables(db)

  const settings = await saveReaderSettings(session.user.id, patch)

  return NextResponse.json(
    { settings },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}

export async function GET() {
  const { session, res } = await getSessionOr401()
  if (res) return res

  await ensureReaderLibraryTables(db)
  const settings = await fetchReaderSettings(session.user.id)

  return NextResponse.json(
    { settings },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
