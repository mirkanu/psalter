import Link from '@/components/Link'
import { ListChecks, Music2 } from "lucide-react"
import { formatPsalmRef, dailyPsalmHref } from "@/lib/daily"

/** Structural subset of DailyReadingWithPsalm that TodayPsalmBadge actually
 *  reads (dayNumber is unused — psalmId, verse range, psalm.id). Lets the
 *  homepage wire in the narrower fetchAllDailyReadingsMinimal() projection
 *  without widening DailyReadingWithPsalm itself (Neon egress — issue #51). */
export interface TodayPsalmReading {
  psalmId: number | null
  startingVerse: number | null
  endingVerse: number | null
  psalm: { id: number; bibleTitle?: string | null } | null
}

/** The pill's own classes, so the two pills are siblings in style. */
const PILL_CLASS =
  "mt-1.5 inline-flex items-center gap-1.5 px-2 py-1.5 rounded-md border border-border text-xs hover:bg-muted hover:border-primary/30 active:translate-y-px transition-all duration-75"

/**
 * Highlighted, clickable "today's psalm" pill for the homepage Daily card,
 * styled to match the ExploreHighlights pills (border, rounded-md, text-xs,
 * amber icon). Rendered via the Daily HomeCard's `children` slot (a sibling
 * CardContent, not nested inside the card's own /daily link) so this can be
 * its own link to /psalms/{id} without creating a nested anchor.
 *
 * Beside it is a second pill, for the reader's own version of the Psalter
 * (issue #326). The home page is static and asks the server nothing about
 * the visitor, so the pill reads the same for everybody: a visitor who is not
 * signed in is sent to the sign-in page by /daily/custom itself, and is
 * brought back afterwards.
 */
export function TodayPsalmBadge({ reading }: { reading: TodayPsalmReading | null }) {
  const psalmId = reading?.psalm?.id ?? reading?.psalmId ?? null

  return (
    <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
      {psalmId !== null && reading && (
        <div>
          <p className="text-sm text-muted-foreground">Today&apos;s Psalm</p>
          <Link
            href={dailyPsalmHref(psalmId, reading.startingVerse, reading.endingVerse)}
            className={PILL_CLASS}
          >
            <Music2 className="h-3.5 w-3.5 text-amber-500 shrink-0" aria-hidden="true" />
            <span>{formatPsalmRef(psalmId, reading.startingVerse, reading.endingVerse, true)}</span>
          </Link>
        </div>
      )}
      <div>
        <p className="text-sm text-muted-foreground">Custom version</p>
        <Link href="/daily?tab=custom" className={PILL_CLASS}>
          <ListChecks className="h-3.5 w-3.5 text-amber-500 shrink-0" aria-hidden="true" />
          <span>Build your own</span>
        </Link>
      </div>
    </div>
  )
}
