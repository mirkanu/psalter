// The reader's own plan — issue #322, redesigned in issue #326.
//
// The standard 365-day plan is one reading a day, and it is unchanged. This
// page is the other cut of the *same* material: the Psalter divided so that
// no day asks for more than a chosen number of stanzas, for a reader who
// cannot sing a whole psalm at a sitting but does not want to skip anything.
//
// The plan is computed on the server (`src/lib/custom-plan.ts`) and the
// reader's progress is stored against their account, so it survives a reload,
// a new device, and a change of the stanza count.
export const dynamic = 'force-dynamic'

import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import type { Metadata } from 'next'
import Breadcrumbs from '@/components/Breadcrumbs'
import { auth } from '@/lib/auth'
import { db } from '@/db'
import { ensureCustomPlanTables } from '@/lib/custom-plan-schema'
import {
  fetchCustomPlan,
  fetchCustomPlanTicks,
  fetchCustomPlanTickTimes,
  fetchPlanReadings,
  fetchPlanVersions,
} from '@/db/queries/custom-plan'
import {
  buildPlanMaterial,
  cutByReading,
  cutByStanzaCount,
  planGroupHref,
  stanzaKey,
} from '@/lib/custom-plan'
import type { PlanDayView, PlanDayGroupView } from '@/components/custom-plan/CustomPlanView'
import { CustomPlanView } from '@/components/custom-plan/CustomPlanView'

export const metadata: Metadata = {
  title: 'Build Custom Version | CPRC Psalter',
  description: 'Divide the Psalter into a plan of your own, and keep your place in it.',
}

export default async function CustomPlanPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  // The login form returns the reader to `callbackUrl` after signing in, so
  // the reader comes back to the plan they were building.
  if (!session) redirect('/login?callbackUrl=/daily/custom')

  await ensureCustomPlanTables(db)

  const [readings, versions, plan, ticks, tickTimes] = await Promise.all([
    fetchPlanReadings(),
    fetchPlanVersions(),
    fetchCustomPlan(session.user.id),
    fetchCustomPlanTicks(session.user.id),
    fetchCustomPlanTickTimes(session.user.id),
  ])

  const material = buildPlanMaterial(readings, versions)

  const mode = plan?.mode ?? 'days'
  const stanzasPerDay = plan?.stanzasPerDay ?? 4
  const built = plan?.built ?? false
  // The limit to one psalm a day applies to the custom split. The 365-day
  // plan's days are the daily plan's own readings, and splitting the
  // two-psalm days would make it longer than 365 — so the rule is not
  // applied to that cut, but the reader's choice is still theirs, and it is
  // offered to them when they build a custom split.
  const singlePsalmPerDay = plan?.singlePsalmPerDay ?? true

  const days =
    mode === 'stanzas'
      ? cutByStanzaCount(material, stanzasPerDay, singlePsalmPerDay)
      : cutByReading(material, readings)
  // How many days each cut would take, so the reader can see what their
  // choice would give them before they make it. The stepper counts from one
  // to twenty, and the count is different with and without the limit to one
  // psalm a day, so both are worked out here.
  const daysPlanDays = cutByReading(material, readings).length
  const stanzasPlanDays: Record<number, number> = {}
  const stanzasPlanDaysSingle: Record<number, number> = {}
  for (let x = 1; x <= 20; x++) {
    stanzasPlanDays[x] = cutByStanzaCount(material, x, false).length
    stanzasPlanDaysSingle[x] = cutByStanzaCount(material, x, true).length
  }

  const views: PlanDayView[] = days.map((day) => {
    const groups: PlanDayGroupView[] = day.groups.map((group): PlanDayGroupView => {
      const version = versions.find((v) => v.id === group.versionId)
      const labels = group.stanzaIndices
        .map((index) => version?.labels.find((l) => l.index === index))
        .filter((l): l is NonNullable<typeof l> => Boolean(l))
      const first = labels[0]
      const last = labels[labels.length - 1]
      const verseLabel =
        first && last ? `vv. ${first.firstVerse}-${last.lastVerse}` : ''
      const indices = group.stanzaIndices
      const stanzaLabel =
        indices.length === 1
          ? `stanza ${indices[0]}`
          : `stanzas ${indices[0]}–${indices[indices.length - 1]}`
      return {
        psalmId: group.psalmId,
        verseLabel,
        stanzaLabel,
        href: planGroupHref(group, versions),
        keys: group.stanzaIndices.map((index) => stanzaKey(group.versionId, index)),
      }
    })

    return {
      index: day.index,
      readingDayNumber: day.readingDayNumber,
      stanzaCount: day.stanzaCount,
      groups,
      // When the day was last marked off, so that the page can show the days
      // the reader sang most recently at the top.
      lastTickedAt: groups
        .flatMap((group) => group.keys)
        .reduce<number | null>((latest, key) => {
          const at = tickTimes.get(key)
          if (at === undefined) return latest
          return latest === null || at > latest ? at : latest
        }, null),
    }
  })

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
      <Breadcrumbs
        className="mb-3"
        items={[
          { label: 'Home', href: '/' },
          { label: 'Daily Plan', href: '/daily' },
          { label: 'Custom Version' },
        ]}
      />
      <CustomPlanView
        days={built ? views : []}
        ticks={Array.from(ticks)}
        mode={mode}
        stanzasPerDay={plan?.stanzasPerDay ?? null}
        built={built}
        singlePsalmPerDay={singlePsalmPerDay}
        daysPlanDays={daysPlanDays}
        stanzasPlanDays={stanzasPlanDays}
        stanzasPlanDaysSingle={stanzasPlanDaysSingle}
      />
    </div>
  )
}
