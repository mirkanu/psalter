'use client'

/**
 * The custom version tab of the daily plan's page.
 *
 * The plan is shown *in* the tab, not on a page of its own (issue #329). The
 * daily plan's page is a static route, and the plan's days are computed on
 * the server from the daily plan's readings and every psalm version's text,
 * so the plan cannot be in the page's HTML: the tab fetches it when it is
 * opened, and shows it there.
 *
 * The fetch is the only cost, and only for a reader who opens the tab.
 */

import { useCallback, useEffect, useState } from 'react'
import { CalendarRange } from 'lucide-react'
import Link from '@/components/Link'
import { CustomPlanView } from '@/components/custom-plan/CustomPlanView'
import type { CustomPlanViewData } from '@/components/custom-plan/CustomPlanView'

/** The button's own classes, so the panel's link looks like a house button. */
const BUTTON_CLASS =
  'inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80 active:translate-y-px'

/** Where the reader is sent to sign in, and brought back to. */
const SIGN_IN = `/login?callbackUrl=${encodeURIComponent('/daily?tab=custom')}`

export function CustomPlanTab() {
  const [data, setData] = useState<CustomPlanViewData | null>(null)
  const [state, setState] = useState<'loading' | 'signed-out' | 'ready' | 'failed'>('loading')

  const load = useCallback(async () => {
    try {
      const res = await fetch('/api/custom-plan/plan')
      if (res.status === 401) {
        setState('signed-out')
        return
      }
      if (!res.ok) {
        setState('failed')
        return
      }
      setData((await res.json()) as CustomPlanViewData)
      setState('ready')
    } catch {
      setState('failed')
    }
  }, [])

  useEffect(() => {
    void load()
  }, [load])

  if (state === 'loading') {
    return (
      <p className="text-sm text-muted-foreground">Fetching your plan…</p>
    )
  }

  if (state === 'signed-out') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          Divide the Psalter into days you can sing, and keep your place in it. You
          need an account to build your own version.
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <Link href={SIGN_IN} className={BUTTON_CLASS}>
            <CalendarRange className="h-4 w-4" aria-hidden="true" />
            Sign in to build your version
          </Link>
          {/* Issue #325 — anyone may make their own account, so the page
              offers that as well as signing in. */}
          <Link
            href="/signup?callbackUrl=/daily%3Ftab%3Dcustom"
            className="text-sm text-muted-foreground underline underline-offset-2 hover:text-foreground"
          >
            Create an account
          </Link>
        </div>
      </div>
    )
  }

  if (state === 'failed' || !data) {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-destructive">
          Your plan could not be fetched. Check your connection and try again.
        </p>
        <button type="button" onClick={() => void load()} className={BUTTON_CLASS}>
          Try again
        </button>
      </div>
    )
  }

  return (
    <CustomPlanView
      days={data.days}
      ticks={data.ticks}
      mode={data.plan.mode}
      stanzasPerDay={data.plan.stanzasPerDay}
      built={data.plan.built}
      singlePsalmPerDay={data.plan.singlePsalmPerDay}
      daysPlanDays={data.daysPlanDays}
      stanzasPlanDays={data.stanzasPlanDays}
      stanzasPlanDaysSingle={data.stanzasPlanDaysSingle}
      onPlanChanged={() => void load()}
    />
  )
}
