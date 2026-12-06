// Prefetch-storm probe: load the psalm listing in a real browser and count
// how many RSC (.txt) requests the browser issues on its own.
//
// Why this matters: Next 16's default Link prefetch is "auto" (partial PPR
// prefetch) when a link enters the viewport. /psalms renders ~150 psalm
// links. If the browser prefetches each one, the origin receives a burst of
// RSC requests — and on prod each first-time RSC request for a page whose
// .txt variant is not on disk triggers on-demand generation.
//
// Run:  node scripts/probe-prefetch.mjs [url]

import { chromium } from 'playwright'

const url = process.argv[2] ?? 'https://psalter.gsdlabs.dev/psalms'

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 390, height: 844 } })

const requests = []
page.on('request', (req) => {
  const u = req.url()
  if (u.includes('.txt') || u.includes('_rsc') || u.includes('prefetch')) {
    requests.push({ url: u, at: Date.now(), type: req.resourceType() })
  }
})

const t0 = Date.now()
await page.goto(url, { waitUntil: 'networkidle', timeout: 120000 })
const loadMs = Date.now() - t0

// Give the prefetcher time to fire.
await page.waitForTimeout(5000)

const rsc = requests.filter((r) => r.url.includes('.txt'))
const psalterRsc = rsc.filter((r) => r.url.includes('/psalms/'))

console.log(`URL: ${url}`)
console.log(`load (networkidle): ${loadMs} ms`)
console.log(`total .txt/RSC requests observed: ${requests.length}`)
console.log(`  of which /psalms/ RSC payloads: ${psalterRsc.length}`)
console.log(`  unique /psalms/ payloads: ${new Set(psalterRsc.map((r) => r.url.split('?')[0])).size}`)
console.log(`span of RSC requests: ${rsc.length ? rsc[rsc.length - 1].at - rsc[0].at : 0} ms`)
console.log('first 12 psalm RSC requests:')
for (const r of psalterRsc.slice(0, 12)) {
  console.log(`   +${r.at - t0} ms  ${r.url.replace(/^https:\/\/[^/]+/, '').split('?')[0]}`)
}
console.log('\nall distinct matched request paths (count):')
const byPath = new Map()
for (const r of requests) {
  const p = r.url.replace(/^https:\/\/[^/]+/, '').split('?')[0]
  byPath.set(p, (byPath.get(p) ?? 0) + 1)
}
for (const [p, n] of [...byPath.entries()].sort((a, b) => b[1] - a[1]).slice(0, 20)) {
  console.log(`   ${String(n).padStart(4)}x  ${p}`)
}

await browser.close()
