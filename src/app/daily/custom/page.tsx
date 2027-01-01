// The reader's own plan — issue #322.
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
import { auth } from '@/lib/auth'
import { db } from '@/db'
import { ensureCustomPlanTables } from '@/lib/custom-plan-schema'
import {
  fetchCustomPlan,
  fetchCustomPlanTicks,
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

  const [readings, versions, plan, ticks] = await Promise.all([
    fetchPlanReadings(),
    fetchPlanVersions(),
    fetchCustomPlan(session.user.id),
    fetchCustomPlanTicks(session.user.id),
  ])

  const material = buildPlanMaterial(readings, versions)

  const mode = plan?.mode ?? 'days'
  const stanzasPerDay = plan?.stanzasPerDay ?? 4

  const days =
    mode === 'stanzas'
      ? cutByStanzaCount(material, stanzasPerDay)
      : cutByReading(material, readings)

  // How many days the *other* cut would take, so the reader can see what
  // changing the stanza count would do before they change it.
  const stanzasPlanDays = cutByStanzaCount(material, stanzasPerDay).length

  const views: PlanDayView[] = days.map((day) => ({
    index: day.index,
    readingDayNumber: day.readingDayNumber,
    stanzaCount: day.stanzaCount,
    groups: day.groups.map((group): PlanDayGroupView => {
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
    }),
  }))

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 py-6 md:py-8">
      <h1 className="text-xl font-semibold text-foreground">Build Custom Version</h1>
      <p className="text-sm text-muted-foreground mt-1 mb-6">
        The same Psalter as the daily plan, divided the way you can sing it. Tick a day
        when you have sung it — your place is kept against your account.
      </p>
      <CustomPlanView
        days={views}
        ticks={Array.from(ticks)}
        mode={mode}
        stanzasPerDay={plan?.stanzasPerDay ?? null}
        stanzasPlanDays={stanzasPlanDays}
      />
    </div>
  )
}
