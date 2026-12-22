// Deterministic A/B of the transitions PR #79 and #150 affect.
//
// Every measurement starts from the SAME psalm, so "next" always means the
// same link and the numbers are comparable across runs.
//
//   1. listing load  -> how many RSC requests the browser issues
//   2. listing       -> click a psalm tile (the user's "click into a psalm")
//   3. psalm page    -> click the "next psalm" nav link
//
// The tap in step 2 is a REAL tap, not a synthetic one: the pointer goes down
// and stays down for `--tap-hold` milliseconds before it comes up, which is
// what a finger does. The default Playwright click puts pointerdown and
// pointerup microseconds apart, which is faster than any human and gives a
// tap-imminent prefetch no time to land — a measurement taken that way would
// say the prefetch does nothing when it does.
//
// The `--arm` switch is how the two arms are separated WITHOUT two builds:
//
//   --arm on    the tap-imminent prefetch is allowed to run (issue #150)
//   --arm off   the prefetch request is aborted at the network layer
//
// In the "off" arm the prefetch's route-payload request is blocked while the
// pointer is down, and released the instant the click commits. That is
// exactly what "no tap-imminent prefetch" means, and it keeps both arms on
// the same build, the same server and the same session.
//
// Usage:
//   node scripts/probe-nav-transitions.mjs [url] [label] \
//        [--tap-hold ms] [--rounds n] [--arm on|off|both] [--tile base]

import { chromium } from 'playwright'
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const argv = process.argv.slice(2)
const positional = argv.filter((a) => !a.startsWith('--'))
const flag = (name, fallback) => {
  const i = argv.indexOf(`--${name}`)
  if (i === -1) return fallback
  const v = argv[i + 1]
  return v === undefined || v.startsWith('--') ? true : v
}

const url = positional[0] ?? 'https://psalter-beta.gsdlabs.dev/psalms'
const label = positional[1] ?? 'prod'
const tapHoldMs = Number(flag('tap-hold', 120))
const rounds = Number(flag('rounds', 1))
const armArg = String(flag('arm', 'on'))
const baseTile = Number(flag('tile', 30))

const ARMS = armArg === 'both' ? ['on', 'off'] : [armArg]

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

let rsc = 0
page.on('request', (r) => { if (r.url().includes('_rsc=')) rsc++ })

// --- the tap-imminent prefetch interception (the "off" arm) ---
// Only route-payload requests are intercepted. Matching on the whole URL
// would put every asset request through the handler and add latency to the
// measurement itself.
let blockPath = null
let blocked = 0
await page.route('**/*_rsc=*', async (route) => {
  const req = route.request()
  if (blockPath) {
    try {
      if (new URL(req.url()).pathname === blockPath) {
        blocked++
        await route.abort('failed')
        return
      }
    } catch {}
  }
  await route.continue()
})

function median(xs) {
  const s = [...xs].sort((a, b) => a - b)
  const m = Math.floor(s.length / 2)
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2)
}

// --- 1. listing load ---
await page.goto(url, { waitUntil: 'load', timeout: 120000 })
await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
await page.waitForTimeout(8000)
const rscOnListing = rsc

// --- 2. listing -> tap a psalm tile ---
// Each round uses a DIFFERENT tile, so no round benefits from a previous
// round's cached route payload. That is what makes the "off" arm honest.
const results = { on: [], off: [] }

for (let round = 0; round < rounds; round++) {
  for (const arm of ARMS) {
    if (round > 0 || arm !== ARMS[0]) {
      await page.goto(url, { waitUntil: 'load', timeout: 120000 })
      await page.waitForSelector('[data-psalm-box]', { timeout: 60000 })
      await page.waitForTimeout(3000)
    }

    const tiles = page.locator('[data-psalm-box]')
    const count = await tiles.count()
    const index = Math.min(baseTile + round, count - 1)
    const tile = tiles.nth(index)

    // What route is this tile going to? Read it from the DOM so the
    // interception blocks exactly the prefetch for this tile.
    const target = await tile.evaluate((el) => {
      const a = el.closest('a')
      return a ? new URL(a.href).pathname : null
    })

    blocked = 0
    blockPath = arm === 'off' ? target : null

    // Count the route-payload requests this signal causes, separately from the
    // navigation's own request. Reset immediately before the pointer goes
    // down, so the counter starts at zero for every round.
    rsc = 0
    const box = await tile.boundingBox()
    const t = Date.now()
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
    await page.mouse.down()          // pointerdown -> the prefetch starts here
    await page.waitForTimeout(tapHoldMs)
    // Everything the prefetch issued during the hold. The click has not
    // committed yet, so this is the prefetch's own request count.
    const rscDuringHold = rsc
    const tUp = Date.now()
    blockPath = null                  // release: the click's own request is allowed
    await page.mouse.up()            // the click commits
    await page.waitForURL(/\/psalms\//, { timeout: 60000 })
    const tapToPsalmMs = Date.now() - t
    // The navigation itself, from the click that commits it. This is the
    // number the tap-imminent prefetch can actually move: the hold above is
    // the same in both arms and is the visitor's own finger.
    const clickToPsalmMs = Date.now() - tUp
    // The prefetch's requests plus whatever the navigation itself needed. A
    // warm prefetch means the navigation adds nothing.
    const rscDuringTap = rsc

    results[arm].push({ ms: tapToPsalmMs, clickMs: clickToPsalmMs, tile: index, target, blocked, rscDuringHold, rscDuringTap })
  }
}

// --- 3. psalm page -> "next psalm" nav, always starting from the same psalm ---
rsc = 0
await page.goto(`${new URL(url).origin}/psalms/23`, { waitUntil: 'load', timeout: 120000 })
await page.waitForTimeout(6000)
const rscOnPsalmPage = rsc

rsc = 0
const navLinks = page.locator('a[href^="/psalms/"]')
const n = await navLinks.count()
const t3 = Date.now()
await navLinks.nth(n - 1).click({ timeout: 30000, force: true })
await page.waitForURL((u) => !u.toString().endsWith('/psalms/23'), { timeout: 30000 }).catch(() => {})
const nextPsalmMs = Date.now() - t3

console.log(JSON.stringify({
  label,
  tapHoldMs,
  rscOnListingLoad: rscOnListing,
  rscOnPsalmPageLoad: rscOnPsalmPage,
  rscDuringHold: {
    on: results.on.map((r) => r.rscDuringHold),
    off: results.off.map((r) => r.rscDuringHold),
  },
  rscDuringTap: {
    on: results.on.map((r) => r.rscDuringTap),
    off: results.off.map((r) => r.rscDuringTap),
  },
  clickToPsalm: {
    on: {
      tapToPsalm: results.on.map((r) => r.ms),
      clickToPsalm: results.on.map((r) => r.clickMs),
      medianTap: results.on.length ? median(results.on.map((r) => r.ms)) : null,
      medianClick: results.on.length ? median(results.on.map((r) => r.clickMs)) : null,
    },
    off: {
      tapToPsalm: results.off.map((r) => r.ms),
      clickToPsalm: results.off.map((r) => r.clickMs),
      medianTap: results.off.length ? median(results.off.map((r) => r.ms)) : null,
      medianClick: results.off.length ? median(results.off.map((r) => r.clickMs)) : null,
    },
  },
  nextPsalmMs,
}, null, 2))

await browser.close()
