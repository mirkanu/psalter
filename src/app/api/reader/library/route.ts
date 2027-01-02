// The reader's own library, as data — issue #325.
//
// The psalm and tune pages are statically rendered and edge-cached, so
// nothing about a reader may be in their HTML. This endpoint is where the
// browser asks for the reader's own state: what they have marked, what
// they have written, the tune they keep for this psalm, and their
// preferences.
//
// It answers 401 to a reader who is not signed in, and the client treats
// that as "there is no library here" — which is also how it renders for an
// anonymous visitor.
//
// The path is under `/api/reader/`, which contains no `/tunes/`,
// `/explore/`, `/psalms/` or `/precent/` — the `cprc.co.uk` zone's cache
// rules match on those substrings, and one of them caches for a year with
// the edge's TTL overriding the origin's headers.

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { getSessionOr401 } from '@/lib/precent-auth'
import { ensureReaderLibraryTables } from '@/lib/reader-library-schema'
import {
  fetchNote,
  fetchPsalmTuneWithName,
  fetchReaderSettings,
  isFavourite,
} from '@/db/queries/reader-library'

export const dynamic = 'force-dynamic'

/** The reader's state for one page. */
export interface ReaderLibraryState {
  /** The psalm versification's id, when the page is a psalm. */
  psalmVersionId: number | null
  /** The tune's id, when the page is a tune. */
  tuneId: number | null
  /** Whether the psalm versification is marked. */
  psalmFavourite: boolean
  /** Whether the tune is marked. */
  tuneFavourite: boolean
  /** The reader's note on the psalm versification. */
  psalmNote: string | null
  /** The reader's note on the tune. */
  tuneNote: string | null
  /** The tune the reader keeps for this psalm versification. */
  ownTuneId: number | null
  /** The name of that tune, so the picker can label it. */
  ownTuneName: string | null
  /** The reader's preferences. */
  settings: {
    preferOwnTune: boolean
    seenTuneChangeHint: boolean
    seenOpenModal: boolean
  }
}

export async function GET(req: Request) {
  const { session, res } = await getSessionOr401()
  if (res) return res

  const url = new URL(req.url)
  const psalmVersionId = numberParam(url.searchParams.get('psalmVersionId'))
  const tuneId = numberParam(url.searchParams.get('tuneId'))

  await ensureReaderLibraryTables(db)

  const userId = session.user.id

  const [psalmFavourite, tuneFavourite, psalmNote, tuneNote, ownTune, settings] =
    await Promise.all([
      psalmVersionId == null ? Promise.resolve(false) : isFavourite(userId, 'psalm', psalmVersionId),
      tuneId == null ? Promise.resolve(false) : isFavourite(userId, 'tune', tuneId),
      psalmVersionId == null ? Promise.resolve(null) : fetchNote(userId, 'psalm', psalmVersionId),
      tuneId == null ? Promise.resolve(null) : fetchNote(userId, 'tune', tuneId),
      psalmVersionId == null
        ? Promise.resolve(null)
        : fetchPsalmTuneWithName(userId, psalmVersionId),
      fetchReaderSettings(userId),
    ])

  const body: ReaderLibraryState = {
    psalmVersionId,
    tuneId,
    psalmFavourite,
    tuneFavourite,
    psalmNote,
    tuneNote,
    ownTuneId: ownTune?.tuneId ?? null,
    ownTuneName: ownTune?.tuneName ?? null,
    settings,
  }

  return NextResponse.json(body, {
    headers: { 'Cache-Control': 'private, no-store' },
  })
}

/** Reads a query parameter that should be a whole number. */
function numberParam(raw: string | null): number | null {
  if (raw == null || raw === '') return null
  const value = Number(raw)
  if (!Number.isInteger(value) || value < 1) return null
  return value
}
