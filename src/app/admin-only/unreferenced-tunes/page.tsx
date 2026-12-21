export const dynamic = 'force-dynamic'

import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { fetchUnreferencedTunes } from '@/db/queries/tune-usage'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

/**
 * The tunes that nothing references (issue #96).
 *
 * No psalm recommends them, no historical link names them, and no recorded
 * service sang them. They are in the catalogue, but nothing points at them.
 *
 * This page is a REPORT and not a deletion tool: it offers no way to delete,
 * retire or hide a tune, and nothing in it writes to the database. Whether a
 * tune is part of the congregation's psalter is an editorial decision, taken
 * outside this report (design.md D7).
 */
export default async function UnreferencedTunesPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session || session.user.role !== 'admin') redirect('/login')

  const tunes = await fetchUnreferencedTunes()

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold mb-2">Tunes nothing references</h1>
      <p className="text-sm text-muted-foreground mb-4">
        {tunes.length} of the site&apos;s tunes are referenced by no psalm, no
        historical link and no recorded service. This is a report: it changes
        nothing, and deleting or retiring a tune is a decision taken outside
        it.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Tune</TableHead>
            <TableHead scope="col">Psalm links</TableHead>
            <TableHead scope="col">Services</TableHead>
            <TableHead scope="col">Sets</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {tunes.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-muted-foreground">
                Every tune is referenced by something.
              </TableCell>
            </TableRow>
          ) : (
            tunes.map((tune) => (
              <TableRow key={tune.id}>
                <TableCell>{tune.name}</TableCell>
                <TableCell className="font-mono">
                  {tune.psalmLinkCount + tune.historicalPsalmCount}
                </TableCell>
                <TableCell className="font-mono">{tune.serviceCount}</TableCell>
                <TableCell className="font-mono">{tune.setCount}</TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}
