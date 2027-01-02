// Marking and unmarking a favourite — issue #325.
//
// A psalm versification or a tune, and whether the reader wants it marked.
// The answer is the new state of the mark, so the client does not have to
// guess.
//
// The path is under `/api/reader/`, which contains none of the substrings
// the `cprc.co.uk` zone's cache rules match on.

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { getSessionOr401 } from '@/lib/precent-auth'
import { ensureReaderLibraryTables } from '@/lib/reader-library-schema'
import { markFavourite, unmarkFavourite } from '@/db/queries/reader-library'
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

  const kind = body.kind
  if (kind !== 'psalm' && kind !== 'tune') {
    return NextResponse.json(
      { error: "kind must be 'psalm' or 'tune'" },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    )
  }

  const targetId = body.targetId
  if (typeof targetId !== 'number' || !Number.isInteger(targetId) || targetId < 1) {
    return NextResponse.json(
      { error: 'targetId must be a whole number' },
      { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
    )
  }

  const favourited = body.favourited !== false

  await ensureReaderLibraryTables(db)

  if (favourited) {
    await markFavourite(session.user.id, kind, targetId)
  } else {
    await unmarkFavourite(session.user.id, kind, targetId)
  }

  return NextResponse.json(
    { kind, targetId, favourited },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
