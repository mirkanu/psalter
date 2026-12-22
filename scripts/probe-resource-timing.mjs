// Resource-timing breakdown for the psalm listing.
//
// Usage: node scripts/probe-resource-timing.mjs [url] [label]
//
// Why: the listing page's DOM-ready time differs hugely between the two
// origins. This attributes it to specific resources (document vs JS chunks vs
// RSC prefetches) rather than guessing.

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

const t0 = Date.now()
await page.goto(url, { waitUntil: 'load', timeout: 120000 })
const loadMs = Date.now() - t0

const res = await page.evaluate(() => {
  const nav = performance.getEntriesByType('navigation')[0]
  const paints = Object.fromEntries(
    performance.getEntriesByType('paint').map((p) => [p.name, Math.round(p.startTime)]),
  )
  const all = performance.getEntriesByType('resource')
  const by = (pred) => all.filter(pred)
  const summarise = (list) => ({
    count: list.length,
    totalBytes: list.reduce((s, r) => s + (r.transferSize || 0), 0),
    maxDuration: list.length ? Math.round(Math.max(...list.map((r) => r.duration))) : 0,
    totalDuration: Math.round(list.reduce((s, r) => s + r.duration, 0)),
  })
  return {
    domContentLoaded: Math.round(nav.domContentLoadedEventEnd - nav.startTime),
    domInteractive: Math.round(nav.domInteractive - nav.startTime),
    responseEnd: Math.round(nav.responseEnd - nav.startTime),
    paints,
    js: summarise(by((r) => r.name.includes('.js'))),
    css: summarise(by((r) => r.name.includes('.css'))),
    rsc: summarise(by((r) => r.name.includes('_rsc=') || r.name.includes('.txt'))),
    images: summarise(by((r) => r.initiatorType === 'img' || r.name.match(/\.(png|jpg|jpeg|webp|svg|woff2?)(\?|$)/))),
    all: summarise(all),
  }
})

console.log(JSON.stringify({ label, url, loadMs, ...res }, null, 2))
await browser.close()
