// Functional smoke test for the PR79 build.
//
// The change swaps next/link for a wrapper. This checks that pages still
// render, that links still navigate, and that no page 500s.
//
// Usage: node scripts/probe-smoke.mjs [url] [label]

import { chromium } from 'playwright'
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? 'https://psalter-beta.gsdlabs.dev'
const label = process.argv[3] ?? 'beta'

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

const consoleErrors = []
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 120)) })
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + String(e).slice(0, 120)))

const paths = ['/', '/psalms', '/psalms/23', '/psalms/23/study', '/tunes', '/explore', '/daily', '/changelog', '/login']
const results = []

for (const p of paths) {
  const before = consoleErrors.length
  let status = 0
  let err = null
  try {
    const res = await page.goto(url + p, { waitUntil: 'domcontentloaded', timeout: 60000 })
    status = res?.status() ?? 0
    await page.waitForTimeout(2500)
  } catch (e) {
    err = String(e).split('\n')[0].slice(0, 100)
  }
  const newErrors = consoleErrors.length - before
  results.push({ path: p, status, consoleErrors: newErrors, err })
}

// Navigation check: click a psalm tile from the listing and confirm we land
// on a psalm page with real content.
await page.goto(url + '/psalms', { waitUntil: 'load', timeout: 60000 })
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
await page.waitForTimeout(2000)
let navOk = false
try {
  await page.locator('[data-psalm-box]').nth(5).click({ timeout: 30000, force: true })
  await page.waitForURL(/\/psalms\/\d+/, { timeout: 30000 })
  await page.waitForTimeout(1500)
  // Psalm pages have no <h1>; check for the actual psalm content instead.
  const body = await page.locator('body').first().innerText().catch(() => null)
  const hasLyrics = Boolean(body && /psalm/i.test(body) && body.length > 400)
  navOk = /\/psalms\/\d+/.test(page.url()) && hasLyrics
  var navDetail = {
    url: page.url().replace(url, ''),
    bodyChars: body ? body.length : 0,
    hasPsalmContent: hasLyrics,
  }
} catch (e) {
  var navDetail = { error: String(e).split('\n')[0].slice(0, 100) }
}

console.log(JSON.stringify({
  label,
  url,
  pages: results,
  navigationWorks: navOk,
  navigationDetail: navDetail,
  totalConsoleErrors: consoleErrors.length,
}, null, 2))

await browser.close()
