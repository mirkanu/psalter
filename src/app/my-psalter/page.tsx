// The reader's own library — issue #325.
//
// Everything the reader has marked, written, or kept, in one place: the
// psalms they have marked, the tunes they have marked, the notes they have
// written, and the tunes they keep for particular psalms.
//
// The page is server-rendered and never cached: it is the reader's own
// content, and the edge must not keep a copy of it.

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { auth } from '@/lib/auth'
import { db } from '@/db'
import { ensureReaderLibraryTables } from '@/lib/reader-library-schema'
import { fetchReaderLibrary } from '@/db/queries/reader-library'
import { MyPsalter } from '@/components/reader/MyPsalter'

export const dynamic = 'force-dynamic'

export const metadata = {
  title: 'My Psalter | CPRC Psalter',
  description: 'Your favourites, notes and tunes.',
}

export default async function MyPsalterPage() {
  const session = (await auth.api.getSession({ headers: await headers() })) as {
    user: { id: string }
  } | null

  // Not signed in — the sign-in page, with a way back here.
  if (!session) redirect('/login?callbackUrl=/my-psalter')

  await ensureReaderLibraryTables(db)

  const library = await fetchReaderLibrary(session.user.id)

  return <MyPsalter library={library} />
}
