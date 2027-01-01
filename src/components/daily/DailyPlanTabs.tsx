'use client'

/**
 * The daily plan's page, as two tabs.
 *
 * The page offers the two ways of reading the Psalter — the standard 365-day
 * calendar, and the reader's own custom version — and the reader's last
 * choice is remembered in their own browser, so that the page opens on the
 * way they left it.
 *
 * The memory is `localStorage`, not an account setting: it is the reader's
 * own browser's habit, and it must not need a server round trip. The URL
 * wins over it, so `/daily?tab=custom` is a link that opens the custom
 * version, and an unrecognised value falls back to the standard tab.
 *
 * The page itself is static — the server renders the standard tab, and the
 * reader's own browser decides which panel is shown. The choice is applied in
 * a layout effect, before the browser paints, so a reader who last used the
 * custom version does not see the calendar flash.
 */

import { useLayoutEffect, useState, type ReactNode } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

/** Where the reader's last choice is kept, in their own browser. */
const STORAGE_KEY = 'psalter.daily.tab'

/** The two tabs, in the order they are shown. */
const TABS = [
  { value: 'days', label: '365 days' },
  { value: 'custom', label: 'Custom version' },
] as const

/** The panel the selected tab controls, in the house style. */
const PANEL_CLASS = 'rounded-lg border border-border bg-muted/30 p-4 mt-4'

/**
 * The custom version tab holds the plan, which has cards of its own. A box
 * around a box would read as two things, so this panel is left plain.
 */
const PLAIN_PANEL_CLASS = 'mt-4'

export function DailyPlanTabs({
  days,
  custom,
}: {
  /** The standard calendar. */
  days: ReactNode
  /** The custom version's panel. */
  custom: ReactNode
}) {
  const [tab, setTab] = useState<string>('days')

  useLayoutEffect(() => {
    const fromUrl = new URLSearchParams(window.location.search).get('tab')
    if (fromUrl === 'days' || fromUrl === 'custom') {
      setTab(fromUrl)
      return
    }
    try {
      const stored = window.localStorage.getItem(STORAGE_KEY)
      if (stored === 'days' || stored === 'custom') setTab(stored)
    } catch {
      // A browser that will not let us keep the choice is a browser that
      // simply opens on the standard tab.
    }
  }, [])

  function onChange(value: string) {
    setTab(value)
    try {
      window.localStorage.setItem(STORAGE_KEY, value)
    } catch {
      // The choice is remembered for this page load at least.
    }
    try {
      const url = new URL(window.location.href)
      url.searchParams.set('tab', value)
      window.history.replaceState(null, '', url)
    } catch {
      // The address bar is a convenience, not a requirement.
    }
  }

  return (
    <Tabs value={tab} onValueChange={onChange}>
      <TabsList className="flex flex-wrap h-auto gap-1 rounded-lg bg-muted p-1 border border-border w-full sm:w-auto">
        {TABS.map(({ value, label }) => (
          <TabsTrigger
            key={value}
            value={value}
            className="rounded-md border-b-[3px] border-b-transparent data-[active]:border-b-foreground data-[active]:text-foreground"
          >
            {label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="days" className={PANEL_CLASS}>
        {days}
      </TabsContent>
      <TabsContent value="custom" className={PLAIN_PANEL_CLASS}>
        {custom}
      </TabsContent>
    </Tabs>
  )
}
