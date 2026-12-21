'use client'

import { useState } from 'react'
import Link from '@/components/Link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { PsalmPickerModal } from '@/components/PsalmPickerModal'
import type { PsalmRow } from '@/components/PsalmListingGrid'
import { describeTuneUsage } from '@/lib/tune-usage-text'

interface PsalmEntry {
  id: number
  bibleTitle: string | null
  firstLine: string | null
  slug?: string
  displayLabel?: string
}

interface PsalmsByTuneSectionProps {
  recommendedPsalms: PsalmEntry[]
  otherPsalms: PsalmEntry[]
  /**
   * The psalm versions this tune was historically sung to — a different
   * relation from the recommended and backup links above, and the two are
   * never mixed.
   */
  historicalPsalms?: PsalmEntry[]
  psalmsForMeter: { id: number; bibleTitle: string | null; firstLine: string | null; lyricsImportedRaw: string | null }[]
  allPsalmRows: PsalmRow[]
  tuneId: number
  meter: string | null
  /**
   * Issue #96: how widely this tune is used — the recorded services that sang
   * it and the precenting sets that chose it. The figures are those of the
   * moment the page was built.
   */
  usage?: { serviceCount: number; setCount: number } | null
}

function PsalmCard({ psalm }: { psalm: PsalmEntry }) {
  const href = psalm.slug ? `/psalms/${psalm.slug}` : `/psalms/${psalm.id}`
  const label = psalm.displayLabel ?? String(psalm.id)
  return (
    <Link
      href={href}
      className="flex flex-col py-2 px-2 min-h-[44px] rounded-lg border border-border bg-card hover:border-primary transition-colors duration-200 active:bg-muted active:scale-[0.98] transition-transform duration-75"
      aria-label={`Psalm ${label}`}
    >
      <span className="text-xs font-semibold font-mono tabular-nums text-foreground leading-none">
        {label}
      </span>
      {psalm.firstLine && (
        <span className="text-xs text-muted-foreground mt-0.5 leading-snug line-clamp-2">
          {psalm.firstLine}
        </span>
      )}
    </Link>
  )
}

/**
 * The psalms a tune is also used with — the psalm versions that name it as
 * their backup tune, and the psalm versions it was historically sung to,
 * as ONE list.
 *
 * The historical ones come first (the list is headed "Also historically used
 * with"), then the backup links, each group in psalm order, with a psalm
 * that is in both groups listed once.
 */
export function mergeAlsoPsalms(
  otherPsalms: PsalmEntry[],
  historicalPsalms: PsalmEntry[],
): PsalmEntry[] {
  const byPsalm = (a: PsalmEntry, b: PsalmEntry) =>
    a.id - b.id || String(a.displayLabel ?? '').localeCompare(String(b.displayLabel ?? ''))

  const seen = new Set<string>()
  const merged: PsalmEntry[] = []
  for (const psalm of [
    ...[...historicalPsalms].sort(byPsalm),
    ...[...otherPsalms].sort(byPsalm),
  ]) {
    const key = `${psalm.id}:${psalm.displayLabel ?? ''}`
    if (seen.has(key)) continue
    seen.add(key)
    merged.push(psalm)
  }
  return merged
}

export function PsalmsByTuneSection({
  recommendedPsalms,
  otherPsalms,
  historicalPsalms = [],
  psalmsForMeter,
  allPsalmRows,
  tuneId,
  meter,
  usage = null,
}: PsalmsByTuneSectionProps) {
  const [dialogOpen, setDialogOpen] = useState(false)
  const router = useRouter()
  const allPsalms = [...recommendedPsalms, ...otherPsalms]
  const existingIds = new Set(allPsalms.map((p) => p.id))
  const hasAlternates = psalmsForMeter.some((p) => !existingIds.has(p.id))
  // One list: the psalms this tune is also used with — the backup links and
  // the historical usage together.
  const alsoPsalms = mergeAlsoPsalms(otherPsalms, historicalPsalms)

  return (
    <section>
      <h2 className="text-lg font-semibold text-foreground mb-4">Sing this tune</h2>

      {recommendedPsalms.length > 0 ? (
        <>
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Recommended Psalms
              </h3>
              {usage ? (
                <p className="text-xs text-muted-foreground mt-1">
                  {describeTuneUsage(usage)}
                </p>
              ) : null}
            </div>
            {hasAlternates && (
              <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
                Sing to a different psalm
              </Button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 mb-6">
            {recommendedPsalms.map((psalm) => (
              <PsalmCard key={psalm.id} psalm={psalm} />
            ))}
          </div>
        </>
      ) : (
        <>
          {alsoPsalms.length === 0 ? (
            <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
              Select Psalm
            </Button>
          ) : null}
        </>
      )}

      {/* The psalms this tune is also used with — the backup links and the
          historical usage, as one list. */}
      {alsoPsalms.length > 0 && (
        <div className={recommendedPsalms.length > 0 ? 'mt-8' : ''}>
          <div className="flex items-center justify-between gap-3 mb-3">
            <div>
              <h3 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                Also historically used with
              </h3>
              {recommendedPsalms.length === 0 && usage ? (
                <p className="text-xs text-muted-foreground mt-1">
                  {describeTuneUsage(usage)}
                </p>
              ) : null}
            </div>
            {hasAlternates && (
              <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
                Sing to a different psalm
              </Button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
            {alsoPsalms.map((psalm) => (
              <PsalmCard
                key={`${psalm.id}-${psalm.displayLabel ?? ''}`}
                psalm={psalm}
              />
            ))}
          </div>
          {recommendedPsalms.length === 0 ? (
            <div className="mt-4">
              <Button variant="outline" size="sm" onClick={() => setDialogOpen(true)}>
                Select a Psalm
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <PsalmPickerModal
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        psalms={allPsalmRows}
        title="Select Psalm"
        onSelect={(p) => { setDialogOpen(false); router.push(`/psalms/${p.slug}?tune=${tuneId}`) }}
      />
    </section>
  )
}
