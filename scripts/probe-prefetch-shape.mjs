// Breaks the "prefetch storm" down into its parts.
//
// Counts, for one load of the psalm listing:
//   - how many <Link> elements are on the page
//   - how many network requests the browser issues
//   - how many are prefetches (vs real navigations)
//   - which segments each prefetch asks for
//   - how many distinct pages those prefetches cover
//
// Usage: node scripts/probe-prefetch-shape.mjs [url] [label]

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

const reqs = []
page.on('request', (r) => {
  const h = r.headers()
  const isRsc = r.url().includes('_rsc=') || r.url().includes('.txt')
  if (!isRsc) return
  reqs.push({
    path: r.url().replace(/^https?:\/\/[^/]+/, '').split('?')[0],
    prefetch: Boolean(h['next-router-prefetch'] || h['next-router-segment-prefetch']),
    segment: h['next-router-segment-prefetch'] ?? null,
    isPrefetchHeader: h['next-router-prefetch'] ?? null,
  })
})

const t0 = Date.now()
await page.goto(url, { waitUntil: 'load', timeout: 120000 })
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
await page.waitForTimeout(10000)

const linkCount = await page.locator('a[href^="/psalms/"]').count()
const linkTargets = await page.$$eval('a[href^="/psalms/"]', (as) =>
  [...new Set(as.map((a) => a.getAttribute('href')))],
)

const prefetches = reqs.filter((r) => r.prefetch)
const navigations = reqs.filter((r) => !r.prefetch)

const bySegment = {}
for (const r of prefetches) {
  const k = r.segment ?? '(none)'
  bySegment[k] = (bySegment[k] ?? 0) + 1
}

const distinctPages = new Set(
  prefetches.map((r) => r.path.replace(/^\//, '').split('/').slice(0, 2).join('/')),
)

console.log(JSON.stringify({
  label,
  url,
  linksOnPage: linkCount,
  distinctLinkTargets: linkTargets.length,
  totalRscRequests: reqs.length,
  prefetchRequests: prefetches.length,
  nonPrefetchRequests: navigations.length,
  distinctPagesPrefetched: distinctPages.size,
  requestsPerPrefetchedPage: +(prefetches.length / Math.max(distinctPages.size, 1)).toFixed(2),
  requestsPerLinkOnPage: +(prefs(prefetches.length, linkCount)).toFixed(2),
  prefetchesBySegment: bySegment,
  elapsedMs: Date.now() - t0,
}, null, 2))

function prefs(a, b) { return b ? a / b : 0 }

await browser.close()
