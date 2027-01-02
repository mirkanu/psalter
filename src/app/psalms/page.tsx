// Issue #82 Phase 2: T1 indefinite ISR for the psalm listing.
export const dynamic = 'force-static'
export const revalidate = false
import { PsalmListingGridClient } from "@/components/PsalmListingGridClient"
import { fetchPsalmListRows } from "@/db/queries/psalms"
import Breadcrumbs from "@/components/Breadcrumbs"
import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "Psalms | CPRC Psalter",
  description: "Browse all 150 psalms of the Scottish Psalter.",
}

export default async function PsalmsPage() {
  const listRows = await fetchPsalmListRows()

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
      <Breadcrumbs
        className="mb-4"
        items={[{ label: "Home", href: "/" }, { label: "Psalms" }]}
      />
      <div className="mb-6 mt-4">
        <h1 className="font-sans text-3xl md:text-4xl font-bold text-foreground mb-3 relative inline-block after:content-[''] after:absolute after:left-0 after:right-0 after:-bottom-1 after:h-1 after:rounded-full after:bg-primary">
          Psalms
        </h1>
        <p className="text-muted-foreground text-base">
          Browse all 150 psalms of the Scottish Psalter.
        </p>
      </div>
      <PsalmListingGridClient psalms={listRows} withStanzaSelector showReaderMarks />
    </div>
  )
}
