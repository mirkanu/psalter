// The reader's own plan — issue #322, redesigned in issue #326, and shown in
// the daily plan's page in issue #329.
//
// The plan is not on a page of its own any more: it is in the custom version
// tab of the daily plan's page (`/daily?tab=custom`), which is where the
// reader is taken when they follow the home page's way to it, and where the
// sign-in returns them.
//
// This address keeps working, so that the links already given out — the home
// page's pill, the sign-in callback, a bookmark — lead to the one place the
// plan lives.
export const dynamic = 'force-static'

import { redirect } from 'next/navigation'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Build Custom Version | CPRC Psalter',
  description: 'Divide the Psalter into a plan of your own, and keep your place in it.',
}

export default function CustomPlanPage() {
  redirect('/daily?tab=custom')
}
