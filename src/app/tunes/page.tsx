// Issue #82 Phase 2: T1 indefinite ISR for the tune index.
// TLIST-03 / iOS Safari detection now happens inside TuneTable itself via the
// navigator.userAgent client fallback (see isIOSDetected in TuneTable) so we no
// longer need headers() at the route segment level.
export const dynamic = 'force-static'
export const revalidate = false
import { Suspense } from "react"
import type { Metadata } from "next"
import { fetchAllTunes } from "@/db/queries/tunes"
import { fetchTuneUsage, usageForTune } from "@/db/queries/tune-usage"
import { TuneTable } from "@/components/TuneTable"
import Breadcrumbs from "@/components/Breadcrumbs"

export const metadata: Metadata = {
  title: "Tunes | CPRC Psalter",
  description: "Browse all tunes in the Scottish Psalter.",
}

export default async function TunesPage() {
  const allTunes = await fetchAllTunes()

  // Issue #96: the same usage signal the tune's own page carries — how many
  // recorded services sang the tune, and how many precenting sets chose it.
  // Read at build time, so the list stays prerendered.
  const usage = await fetchTuneUsage()
  const tunesWithUsage = allTunes.map((tune) => {
    const figures = usageForTune(usage, tune.id)
    return {
      ...tune,
      usage: { serviceCount: figures.serviceCount, setCount: figures.setCount },
    }
  })

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
      <Breadcrumbs
        className="mb-4"
        items={[{ label: "Home", href: "/" }, { label: "Tunes" }]}
      />
      <div className="mb-6 mt-4">
        <h1 className="font-sans text-3xl md:text-4xl font-semibold text-foreground mb-3 relative inline-block after:content-[''] after:absolute after:left-0 after:right-0 after:-bottom-1 after:h-1 after:rounded-full after:bg-primary">
          Tunes
        </h1>
        <p className="text-muted-foreground text-base">
          {allTunes.length} tunes in the CPRC tune index, sorted by number of recommended psalms.
        </p>
      </div>
      <Suspense fallback={<div className="h-64 bg-muted animate-pulse rounded" />}>
        <TuneTable tunes={tunesWithUsage} />
      </Suspense>
    </div>
  )
}
