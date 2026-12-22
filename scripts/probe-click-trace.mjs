// Traces the exact network exchange for ONE client-side navigation.
//
// Usage: node scripts/probe-click-trace.mjs [url] [label]
//
// The click trace is what distinguishes "the page is slow" from "the
// navigation is slow": it shows which request the click waits on, how long
// that request took, and what the server answered with.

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

await page.goto(url, { waitUntil: 'load', timeout: 120000 })
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
await page.waitForTimeout(8000)

// Start recording only for the click.
const log = []
const t0 = Date.now()
page.on('request', (r) => log.push({ t: Date.now() - t0, kind: 'req', method: r.method(), url: r.url() }))
page.on('response', async (r) => {
  const req = r.request()
  log.push({
    t: Date.now() - t0,
    kind: 'res',
    status: r.status(),
    url: r.url(),
    headers: Object.fromEntries(
      Object.entries(r.headers()).filter(([k]) =>
        /x-nextjs|cache-control|cf-cache|content-type/i.test(k),
      ),
    ),
  })
})

const tile = page.locator('[data-psalm-box]').nth(30)
await tile.click({ timeout: 30000, force: true })
await page.waitForURL(/\/psalms\/\d/, { timeout: 60000 })
await page.waitForTimeout(3000)

console.log(`=== ${label} click trace (${url}) ===`)
console.log(`navigation completed at +${Date.now() - t0} ms\n`)
for (const e of log) {
  const short = e.url.replace(/^https?:\/\/[^/]+/, '')
  if (e.kind === 'req') {
    console.log(`+${String(e.t).padStart(6)} ms  REQ  ${short.slice(0, 90)}`)
  } else {
    const h = Object.entries(e.headers ?? {})
      .map(([k, v]) => `${k}=${v}`)
      .join(' ')
    console.log(`+${String(e.t).padStart(6)} ms  RES  ${String(e.status)} ${short.slice(0, 70)}  ${h.slice(0, 110)}`)
  }
}

await browser.close()
