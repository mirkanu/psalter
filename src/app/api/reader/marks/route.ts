// The reader's marks on the psalms — issue #339.
//
// The psalm listing shows the reader's own marks: the heart on the psalms
// they have marked, the note on the psalms they have written about, and the
// tune on the psalms they keep a tune of their own for.
//
// The listing is statically rendered and the edge caches it for a year, so
// nothing about a reader may be in that HTML. This endpoint is where the
// browser asks for the reader's marks: three lists of psalm versification
// ids, and nothing else.
//
// It answers 401 to a reader who is not signed in, and the client treats
// that as "there are no marks here" — which is also how the listing renders
// for an anonymous visitor.
//
// The path is under `/api/reader/`, which contains no `/tunes/`,
// `/explore/`, `/psalms/` or `/precent/` — the `cprc.co.uk` zone's cache
// rules match on those substrings, and one of them caches for a year with
// the edge's TTL overriding the origin's headers.

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { getSessionOr401 } from '@/lib/precent-auth'
import { ensureReaderLibraryTables } from '@/lib/reader-library-schema'
import { fetchReaderMarks } from '@/db/queries/reader-library'

export const dynamic = 'force-dynamic'

export async function GET() {
  const { session, res } = await getSessionOr401()
  if (res) return res

  await ensureReaderLibraryTables(db)

  const marks = await fetchReaderMarks(session.user.id)

  return NextResponse.json(marks, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}
