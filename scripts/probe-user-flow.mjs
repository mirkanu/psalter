// End-to-end latency probe for the reported symptom.
//
// Measures, in a real browser at phone width:
//   1. cold load of the psalm listing
//   2. the click into a psalm (client-side navigation)
//   3. a second click into another psalm
//
// Usage:  node scripts/probe-user-flow.mjs [url] [label]
// The URL should be the ORIGIN (no Cloudflare in front) to measure the
// server-side cost; run it against prod and beta and compare.

import { chromium } from 'playwright'
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? 'https://psalter.cprc.co.uk/psalms'
const label = process.argv[3] ?? 'prod'

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    extraHTTPHeaders: cloudflareAccessHeaders(),

// The onboarding tour shows on a first visit and covers the viewport with a
// pointer-events-auto overlay, so clicks on the listing hit the overlay
// instead of the tile. Mark the tour as seen so the probe measures navigation
// latency rather than the tour.
await context.addInitScript(() => {
  try {
    localStorage.setItem('psalter.tour.initialDone', 'true')
    localStorage.setItem('psalter.tour.audioDone', 'true')
    localStorage.setItem('psalter.tour.swipeDone', 'true')
  } catch {}
})

const page = await context.newPage()

const rscReqs = []
page.on('request', (r) => {
  if (r.url().includes('_rsc=') || r.url().includes('.txt')) {
    rscReqs.push(r.url().replace(/^https?:\/\/[^/]+/, '').split('?')[0])
  }
})

const marks = []
const t0 = Date.now()
const at = (label) => marks.push([label, Date.now() - t0])

page.on('response', (r) => {
  if (r.url().includes('_rsc=')) {
    rscReqs.push(`${r.status()} ${r.url().replace(/^https?:\/\/[^/]+/, '').split('?')[0]}`)
  }
})

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 })
at('listing DOM ready')
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
at('psalm tiles rendered')

// Let the prefetcher settle.
await page.waitForTimeout(6000)
const prefetchCount = rscReqs.length

// Dismiss the onboarding-tour overlay if it is showing — it is a fixed
// full-screen layer that intercepts pointer events.
const skip = page.getByRole('button', { name: /skip tour/i }).first()
if (await skip.count()) {
  await skip.click({ timeout: 5000, force: true }).catch(() => {})
  await page.waitForTimeout(800)
}

// Click the 12th psalm tile (mid-list, so it has been prefetched).
const tiles = page.locator('[data-psalm-box]')
const n = await tiles.count()
const target = tiles.nth(Math.min(11, n - 1))

const clickStart = Date.now()
await target.click()
await page.waitForURL(/\/psalms\//, { timeout: 60000 })
const clickMs = Date.now() - clickStart
await page.waitForTimeout(2500)

const url1 = page.url()

// A second psalm, from the prev/next nav inside the psalm page.
const next = page.locator('a[href^="/psalms/"]').first()
let navMs = null
if (await next.count()) {
  const s = Date.now()
  await next.click()
  await page.waitForURL(/\/psalms\/\d+/, { timeout: 60000 })
  navMs = Date.now() - s
  await page.waitForTimeout(1500)
}

console.log(JSON.stringify({
  label,
  url,
  listingDomReadyMs: marks.find((m) => m[0] === 'listing DOM ready')[1],
  tilesRenderedMs: marks.find((m) => m[0] === 'psalm tiles rendered')[1],
  tilesOnPage: n,
  prefetchRscRequests: prefetchCount,
  clickToPsalmMs: clickMs,
  firstPsalmUrl: url1,
  inPageNavMs: navMs,
  distinctRscTargets: new Set(rscReqs.map((r) => String(r).split(' ').pop())).size,
}, null, 2))

await browser.close()
