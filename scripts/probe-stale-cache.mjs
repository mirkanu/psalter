// The decisive test for the reported symptom.
//
// The complaint is: "very slow to load, seemingly on cold starts (if nobody
// has used it for minutes)". Next 16 sets `staleTimes.static = 300` — the
// CLIENT router cache expires 5 minutes after a payload was cached. So a
// navigation 5+ minutes after the last one must re-fetch the RSC payload from
// the origin instead of reusing the cached one.
//
// This probe measures a click IMMEDIATELY after load, and the same click
// after an idle gap longer than the 300 s router-cache TTL.
//
// Usage: node scripts/probe-stale-cache.mjs [url] [label] [idleSeconds]

import { chromium } from 'playwright'
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? 'https://psalter.cprc.co.uk/psalms'
const label = process.argv[3] ?? 'prod'
const IDLE = Number(process.argv[4] ?? 330)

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

// Record every request the navigation itself makes.
let navReqs = []
page.on('request', (r) => {
  const u = r.url()
  if (u.includes('_rsc=') && !u.includes('next-router-prefetch')) {
    navReqs.push({ t: Date.now(), url: u.replace(/^https?:\/\/[^/]+/, '').split('?')[0] })
  }
})

async function clickAndMeasure(tileIndex) {
  navReqs = []
  const t0 = Date.now()
  await page.locator('[data-psalm-box]').nth(tileIndex).click({ timeout: 60000, force: true })
  await page.waitForURL(/\/psalms\/\d+/, { timeout: 60000 })
  const ms = Date.now() - t0
  return { ms, navReqs: navReqs.length }
}

await page.goto(url, { waitUntil: 'load', timeout: 120000 })
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
await page.waitForTimeout(8000)

// --- Control: click straight away (router cache warm) ---
const warm = await clickAndMeasure(30)
await page.waitForTimeout(2000)
await page.goBack({ waitUntil: 'load' }).catch(() => {})
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
await page.waitForTimeout(3000)

// --- Test: idle past the 300 s router-cache TTL, then click ---
console.log(`idling ${IDLE}s (past the 300s x-nextjs-stale-time TTL)...`)
await page.waitForTimeout(IDLE * 1000)
const cold = await clickAndMeasure(30)

console.log(JSON.stringify({
  label,
  url,
  routerCacheTtlSeconds: 300,
  idleSeconds: IDLE,
  clickWarmRouterCacheMs: warm.ms,
  clickAfterIdleMs: cold.ms,
  slowdownFactor: +(cold.ms / Math.max(warm.ms, 1)).toFixed(1),
  navRequestsWarm: warm.navReqs,
  navRequestsCold: cold.navReqs,
}, null, 2))

await browser.close()
