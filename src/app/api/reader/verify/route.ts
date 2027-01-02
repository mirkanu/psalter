// The reader's confirmation of their address — issue #325.
//
// The link the reader was sent carries a token. Following it confirms the
// address, deletes the token (so the link cannot be replayed), and returns
// the reader to where they came from.
//
// The confirmation is a courtesy, not a gate: a reader who never confirms
// may still read, sing and keep their library. What it buys is that the
// site can write to them later — a reader who forgets their password can
// only be helped if the site can reach their address.

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { ensureReaderAccountTables } from '@/lib/reader-accounts'
import { consumeVerification, markAccountVerified } from '@/db/queries/reader-accounts'

export const dynamic = 'force-dynamic'

/** Where the reader is sent when the link has expired. */
const EXPIRED = '/reader/verify?status=expired'

/** Where the reader is sent when the link has already been used. */
const USED = '/reader/verify?status=used'

export async function GET(req: Request) {
  const url = new URL(req.url)
  const token = url.searchParams.get('token')

  if (!token) {
    return NextResponse.redirect(new URL(EXPIRED, url.origin), 302)
  }

  await ensureReaderAccountTables(db)

  const userId = await consumeVerification(token)
  if (!userId) {
    return NextResponse.redirect(new URL(EXPIRED, url.origin), 302)
  }

  await markAccountVerified(userId)

  // Back to where the reader was, if they came from somewhere on this
  // site. The `next` is a relative path only — an absolute URL here would
  // be an open redirect.
  const next = url.searchParams.get('next')
  const destination =
    next && next.startsWith('/') && !next.startsWith('//') ? next : '/'

  return NextResponse.redirect(new URL(destination, url.origin), 302)
}
