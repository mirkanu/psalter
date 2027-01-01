'use client'

/**
 * The custom version's panel on the daily plan's page.
 *
 * The page is static, so it does not know who is reading it. The panel asks
 * the reader's own plan — the same endpoint the plan page uses, which answers
 * a reader who is not signed in with a 401 — and says what it can:
 *
 *   - not signed in: that the custom version needs an account, and a way to
 *     sign in that brings them back here;
 *   - signed in, no plan: that they can build one;
 *   - signed in, with a plan: what their plan is, and a way to open it.
 */

import { useEffect, useState } from 'react'
import { CalendarRange } from 'lucide-react'
import Link from '@/components/Link'

/** What the panel knows about the reader. */
type PanelState =
  | { kind: 'loading' }
  | { kind: 'signed-out' }
  | { kind: 'no-plan' }
  | { kind: 'plan'; mode: 'days' | 'stanzas'; stanzasPerDay: number | null }

/** The button's own classes, so the panel's links look like the house buttons. */
const BUTTON_CLASS =
  'inline-flex items-center gap-2 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/80 active:translate-y-px'

export function CustomVersionPanel() {
  const [state, setState] = useState<PanelState>({ kind: 'loading' })

  useEffect(() => {
    let cancelled = false
    fetch('/api/custom-plan')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled) return
        if (!data) {
          setState({ kind: 'signed-out' })
          return
        }
        const plan = data.plan
        if (!plan?.built) {
          setState({ kind: 'no-plan' })
          return
        }
        setState({
          kind: 'plan',
          mode: plan.mode,
          stanzasPerDay: plan.stanzasPerDay,
        })
      })
      .catch(() => {
        if (!cancelled) setState({ kind: 'signed-out' })
      })
    return () => {
      cancelled = true
    }
  }, [])

  if (state.kind === 'loading') {
    return (
      <p className="text-sm text-muted-foreground">
        Your own version of the Psalter, divided the way you can sing it.
      </p>
    )
  }

  if (state.kind === 'signed-out') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          Divide the Psalter into days you can sing, and keep your place in it. You
          need an account to build your own version.
        </p>
        <Link href="/login?callbackUrl=/daily/custom" className={BUTTON_CLASS}>
          <CalendarRange className="h-4 w-4" aria-hidden="true" />
          Sign in to build your version
        </Link>
      </div>
    )
  }

  if (state.kind === 'no-plan') {
    return (
      <div className="flex flex-col items-start gap-3">
        <p className="text-sm text-muted-foreground">
          Divide the Psalter into days you can sing, and keep your place in it.
        </p>
        <Link href="/daily/custom" className={BUTTON_CLASS}>
          <CalendarRange className="h-4 w-4" aria-hidden="true" />
          Build your version
        </Link>
      </div>
    )
  }

  const shape =
    state.mode === 'days'
      ? 'the daily plan, at your own pace'
      : `at most ${state.stanzasPerDay} stanzas a day`

  return (
    <div className="flex flex-col items-start gap-3">
      <p className="text-sm text-muted-foreground">
        Your plan: {shape}. Your place in it is kept against your account.
      </p>
      <Link href="/daily/custom" className={BUTTON_CLASS}>
        <CalendarRange className="h-4 w-4" aria-hidden="true" />
        Open your plan
      </Link>
    </div>
  )
}
