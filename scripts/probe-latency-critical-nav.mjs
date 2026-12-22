// Measures the transitions that visitor-workflows.md says MUST be prefetched.
//
//   - PsalmNav prev/next on a psalm page (Mode A / Mode C equivalent)
//   - a psalm page -> next psalm navigation
//
// PR #79 disables prefetch site-wide and no call site opts back in, so
// these transitions lose the warm-up they were relying on.
//
// Usage: node scripts/probe-latency-critical-nav.mjs [url] [label]

import { chromium } from 'playwright'
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? 'https://psalter-beta.gsdlabs.dev/psalms'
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

const results = []

// --- 1. psalm listing -> click a psalm, then use the in-page prev/next nav
await page.goto(url, { waitUntil: 'load', timeout: 120000 })
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
await page.waitForTimeout(6000)

await page.locator('[data-psalm-box]').nth(30).click({ timeout: 60000, force: true })
await page.waitForURL(/\/psalms\/\d+/, { timeout: 60000 })
await page.waitForTimeout(4000)

// PsalmNav renders prev/next as <Link> — the ones PR #79 turns off.
const navLinks = page.locator('a[href^="/psalms/"]')
const n = await navLinks.count()

for (let i = 0; i < Math.min(3, n); i++) {
  const before = page.url()
  const t = Date.now()
  await navLinks.nth(i).click({ timeout: 30000, force: true }).catch(() => {})
  // Wait for the URL to actually change, then measure — not a fixed sleep.
  await page.waitForURL((u) => u.toString() !== before, { timeout: 30000 }).catch(() => {})
  const ms = Date.now() - t
  await page.waitForTimeout(2000)
  results.push({ transition: `psalmNav link ${i}`, ms })
}

// --- 2. how many RSC requests does a psalm page prefetch on load?
let rsc = 0
page.on('request', (r) => { if (r.url().includes('_rsc=')) rsc++ })
await page.goto(url, { waitUntil: 'load', timeout: 120000 })
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
await page.waitForTimeout(8000)

console.log(JSON.stringify({
  label,
  url,
  psalmNavLinksOnPage: n,
  rscRequestsOnListingLoad: rsc,
  transitions: results,
}, null, 2))

await browser.close()
