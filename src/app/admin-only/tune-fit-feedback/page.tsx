export const dynamic = 'force-dynamic'

import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import Link from '@/components/Link'
import { fetchTuneFitFeedbackByPair } from '@/db/queries/tune-fit-feedback'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

/**
 * The reports, grouped by the psalm-and-tune pair they are about (issue
 * #138).
 *
 * A pair is listed once, with the number of reports against it, and the
 * pairs reported most come first — that is the order in which a revision of
 * the recommended tune should be considered. Within a pair the newest report
 * comes first.
 *
 * The page is admin-only, and redirects to /login for anyone else, exactly
 * as the existing feedback page does.
 */
export default async function TuneFitFeedbackPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session || session.user.role !== 'admin') redirect('/login')

  const pairs = await fetchTuneFitFeedbackByPair()

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-semibold mb-2">Tune fit reports</h1>
      <p className="text-sm text-muted-foreground mb-4">
        Reports that a tune does not fit the psalm it is recommended for. Each
        psalm-and-tune pair is listed once, with the number of reports against
        it.
      </p>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead scope="col">Reports</TableHead>
            <TableHead scope="col">Psalm</TableHead>
            <TableHead scope="col">Tune</TableHead>
            <TableHead scope="col">Notes</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {pairs.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="text-center text-muted-foreground">
                No tune fit reports yet.
              </TableCell>
            </TableRow>
          ) : (
            pairs.map((pair) => (
              <TableRow key={`${pair.psalmId}-${pair.tuneId}`}>
                <TableCell className="font-mono">{pair.count}</TableCell>
                <TableCell>
                  <Link
                    href={`/psalms/${pair.psalmId}`}
                    className="hover:underline underline-offset-2"
                  >
                    {pair.psalmName}
                  </Link>
                  {pair.psalmVersionLabels.length > 0 ? (
                    <span className="text-xs text-muted-foreground">
                      {' '}
                      (versification {pair.psalmVersionLabels.join(', ')})
                    </span>
                  ) : null}
                </TableCell>
                <TableCell>
                  <Link
                    href={`/tunes/${pair.tuneId}`}
                    className="hover:underline underline-offset-2"
                  >
                    {pair.tuneName}
                  </Link>
                </TableCell>
                <TableCell>
                  <ul className="space-y-1">
                    {pair.reports.map((report) => (
                      <li key={report.id} className="text-xs">
                        <span className="text-muted-foreground">
                          {report.createdAt instanceof Date
                            ? report.createdAt.toLocaleString('en-GB')
                            : new Date(report.createdAt).toLocaleString('en-GB')}{' '}
                          ({report.source})
                        </span>
                        {report.note ? <span> — {report.note}</span> : null}
                      </li>
                    ))}
                  </ul>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  )
}
