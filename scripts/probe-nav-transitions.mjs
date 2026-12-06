// Deterministic A/B of the transitions PR #79 affects.
//
// Every measurement starts from the SAME psalm, so "next" always means the
// same link and the numbers are comparable across runs.
//
//   1. listing load  -> how many RSC requests the browser issues
//   2. listing       -> click a psalm tile (the user's "click into a psalm")
//   3. psalm page    -> click the "next psalm" nav link
//
// Usage: node scripts/probe-nav-transitions.mjs [url] [label]

import { chromium } from 'playwright'

const url = process.argv[2] ?? 'https://psalter-beta.gsdlabs.dev/psalms'
const label = process.argv[3] ?? 'prod'
const START_PSALM = '/psalms/23'

const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
await context.addInitScript(() => {
  try {
    localStorage.setItem('psalter.tour.initialDone', 'true')
    localStorage.setItem('psalter.tour.audioDone', 'true')
    localStorage.setItem('psalter.tour.swipeDone', 'true')
  } catch {}
})
const page = await context.newPage()

let rsc = 0
page.on('request', (r) => { if (r.url().includes('_rsc=')) rsc++ })

// --- 1. listing load ---
await page.goto(url, { waitUntil: 'load', timeout: 120000 })
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
await page.waitForTimeout(8000)
const rscOnListing = rsc

// --- 2. listing -> click a psalm tile (deterministic: same index every run) ---
rsc = 0
const t2 = Date.now()
await page.locator('[data-psalm-box]').nth(30).click({ timeout: 60000, force: true })
await page.waitForURL(/\/psalms\/\d+/, { timeout: 60000 })
const clickToPsalmMs = Date.now() - t2
await page.waitForTimeout(3000)

// --- 3. psalm page -> "next psalm" nav, always starting from the same psalm ---
rsc = 0
await page.goto(`${new URL(url).origin}${START_PSALM}`, { waitUntil: 'load', timeout: 120000 })
await page.waitForTimeout(6000)
const rscOnPsalmPage = rsc

rsc = 0
const navLinks = page.locator('a[href^="/psalms/"]')
const n = await navLinks.count()
const t3 = Date.now()
await navLinks.nth(n - 1).click({ timeout: 30000, force: true })
await page.waitForURL((u) => !u.toString().endsWith(START_PSALM), { timeout: 30000 }).catch(() => {})
const nextPsalmMs = Date.now() - t3

console.log(JSON.stringify({
  label,
  rscOnListingLoad: rscOnListing,
  rscOnPsalmPageLoad: rscOnPsalmPage,
  clickToPsalmMs,
  nextPsalmMs,
}))

await browser.close()
