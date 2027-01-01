// The daily plan's page — issue #82 Phase 2: T3 — static export (1-hour ISR
// was Vercel-specific; Hetzner rebuilds on deploy so no cache interval is
// needed).
export const dynamic = 'force-static'
import type { Metadata } from "next"
import { fetchAllDailyReadings } from "@/db/queries/daily"
import { getDayOfYear } from "@/lib/daily"
import { DailyCalendarClient } from "@/components/DailyCalendarClient"
import { DailyPlanTabs } from "@/components/daily/DailyPlanTabs"
import { CustomPlanTab } from "@/components/daily/CustomPlanTab"
import Breadcrumbs from "@/components/Breadcrumbs"

export const metadata: Metadata = {
  title: "Daily Reading Plan | CPRC Psalter",
  description: "365-day Scottish Psalter reading plan.",
}

export default async function DailyPage() {
  const readings = await fetchAllDailyReadings()
  const todayDay = getDayOfYear()

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
      <Breadcrumbs className="mb-3" items={[{ label: "Home", href: "/" }, { label: "Daily Plan" }]} />
      <h1 className="text-xl font-semibold text-foreground">Daily Plan</h1>
      <p className="text-sm text-muted-foreground mt-1 mb-4">The Psalter divided into 365 days. Sing through the whole Psalter in one year!</p>
      <DailyPlanTabs
        days={
          <>
            <p className="text-sm text-muted-foreground mb-4">Click any day in the calendar to sing that psalm.</p>
            <DailyCalendarClient readings={readings} todayDay={todayDay} />
          </>
        }
        custom={<CustomPlanTab />}
      />
    </div>
  )
}
