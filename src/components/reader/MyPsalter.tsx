'use client'

import Link from '@/components/Link'
import { Heart, Music4, NotebookPen } from 'lucide-react'
import type { ReaderLibrary } from '@/db/queries/reader-library'

/**
 * The reader's own library, as a page — issue #325.
 *
 * Four sections: the psalms they have marked, the tunes they have marked,
 * the notes they have written, and the tunes they keep for particular
 * psalms.
 *
 * It is a server-rendered page whose data is the reader's own, so there is
 * nothing here that needs a browser to fetch.
 */
export function MyPsalter({ library }: { library: ReaderLibrary }) {
  const { psalms, tunes, notes, pairings } = library
  const empty =
    psalms.length === 0 && tunes.length === 0 && notes.length === 0 && pairings.length === 0

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
      <header className="mb-8">
        <h1 className="text-2xl md:text-3xl font-bold text-foreground">My Psalter</h1>
        <p className="text-sm text-muted-foreground mt-1">
          The psalms and tunes you have marked, the notes you have written, and
          the tunes you keep for particular psalms.
        </p>
      </header>

      {empty && (
        <p className="text-sm text-muted-foreground">
          Nothing here yet. Mark a psalm with the ♥ in the ⚙ menu on any psalm,
          and it will appear here.
        </p>
      )}

      {psalms.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3 flex items-center gap-2">
            <Heart className="size-4" aria-hidden="true" />
            Favourite psalms
          </h2>
          <ul className="space-y-1">
            {psalms.map((p) => (
              <li key={p.psalmVersionId}>
                <Link
                  href={`/psalms/${p.slug}`}
                  className="text-sm text-foreground underline underline-offset-2 hover:text-primary"
                >
                  Psalm {p.displayLabel}
                  {p.title ? ` — ${p.title}` : ''}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {tunes.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3 flex items-center gap-2">
            <Heart className="size-4" aria-hidden="true" />
            Favourite tunes
          </h2>
          <ul className="space-y-1">
            {tunes.map((t) => (
              <li key={t.tuneId}>
                <Link
                  href={`/tunes/${t.slug}`}
                  className="text-sm text-foreground underline underline-offset-2 hover:text-primary"
                >
                  {t.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {pairings.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3 flex items-center gap-2">
            <Music4 className="size-4" aria-hidden="true" />
            Your tune for each psalm
          </h2>
          <ul className="space-y-1">
            {pairings.map((p) => (
              <li key={p.psalmVersionId} className="text-sm">
                <Link
                  href={`/psalms/${p.slug}`}
                  className="text-foreground underline underline-offset-2 hover:text-primary"
                >
                  Psalm {p.displayLabel}
                </Link>{' '}
                <span className="text-muted-foreground">→</span>{' '}
                <Link
                  href={`/tunes/${p.tuneSlug}`}
                  className="text-foreground underline underline-offset-2 hover:text-primary"
                >
                  {p.tuneName}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {notes.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground mb-3 flex items-center gap-2">
            <NotebookPen className="size-4" aria-hidden="true" />
            Your notes
          </h2>
          <ul className="space-y-3">
            {notes.map((n) => (
              <li key={`${n.kind}-${n.targetId}`}>
                <Link
                  href={n.href}
                  className="text-sm font-medium text-foreground underline underline-offset-2 hover:text-primary"
                >
                  {n.kind === 'tune' ? n.label : `Psalm ${n.label}`}
                </Link>
                <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                  {n.body}
                </p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}
