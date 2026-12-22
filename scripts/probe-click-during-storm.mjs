// Links the prefetch storm to the "I have to click several times" symptom.
//
// Hypothesis: the ~426 RSC prefetch requests that the listing page issues
// saturate the origin's request handling. A navigation request issued while
// that storm is still in flight queues behind it, so the first click appears
// to do nothing and the user clicks again.
//
// Measures click latency for a navigation issued:
//   (a) immediately, while the prefetch storm is still running
//   (b) after the storm has fully drained
//
// Usage: node scripts/probe-click-during-storm.mjs [url] [label]

import { chromium } from 'playwright'
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? 'https://psalter.cprc.co.uk/psalms'
const label = process.argv[3] ?? 'prod'

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
    extraHTTPHeaders: cloudflareAccessHeaders(),
await context.addInitScript(() => {
  try {
    localStorage.setItem('psalter.tour.initialDone', 'true')
    localStorage.setItem('psalter.tour.audioDone', 'true')
    localStorage.setItem('psalter.tour.swipeDone', 'true')
  } catch {}
})
const page = await context.newPage()

let inFlight = 0
let peak = 0
let total = 0
page.on('request', (r) => {
  const u = r.url()
  if (u.includes('_rsc=') || u.includes('.txt')) {
    inFlight++
    peak = Math.max(peak, inFlight)
    total++
  }
})
page.on('requestfinished', () => {
  if (inFlight > 0) inFlight--
})
page.on('requestfailed', () => {
  if (inFlight > 0) inFlight--
})

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 120000 })
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })

// Click IMMEDIATELY — the storm is still running.
const during = { ms: 0, inFlightAtClick: 0 }
{
  const t = Date.now()
  during.inFlightAtClick = inFlight
  await page.locator('[data-psalm-box]').nth(30).click({ timeout: 60000, force: true })
  await page.waitForURL(/\/psalms\/\d+/, { timeout: 60000 })
  during.ms = Date.now() - t
}

// Wait for the storm to drain, then go back and click again.
await page.waitForTimeout(2000)
await page.goBack({ waitUntil: 'domcontentloaded' }).catch(() => {})
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
await page.waitForFunction(() => true, { timeout: 1000 })
// Let the prefetch storm fully drain.
await page.waitForTimeout(20000)
const drained = { ms: 0, inFlightAtClick: inFlight }
{
  const t = Date.now()
  drained.inFlightAtClick = inFlight
  await page.locator('[data-psalm-box]').nth(30).click({ timeout: 60000, force: true })
  await page.waitForURL(/\/psalms\/\d+/, { timeout: 60000 })
  drained.ms = Date.now() - t
}

console.log(JSON.stringify({
  label,
  url,
  totalPrefetchRequests: total,
  peakConcurrentPrefetches: peak,
  clickDuringStorm: { ms: during.ms, inFlightRequestsAtClick: during.inFlightAtClick },
  clickAfterStormDrained: { ms: drained.ms, inFlightRequestsAtClick: drained.inFlightAtClick },
  penaltyMs: during.ms - drained.ms,
  penaltyFactor: +(during.ms / Math.max(drained.ms, 1)).toFixed(1),
}, null, 2))

await browser.close()
