// Probe the inline fallback recording on the preview.
//
// The sing view's mini bar plays a tune's recording. When the SoundCloud
// recording cannot play — a row in the development copy's recording_health
// table — the tune's YouTube recording is played **in the same slot**: the
// same position, the same height, no panel and no modal over the page.
//
// This probe opens a psalm whose SoundCloud recording has been marked dead,
// switches the bar to the recording, and measures the fallback's box, the
// bar's height and the sing view's document scroll.
//
// Usage: node scripts/probe-recording-inline.mjs [url]
import { chromium } from '/home/gsd/infra/node_modules/playwright/index.mjs'

const URL = process.argv[2] ?? 'https://psalter-beta.gsdlabs.dev/psalms/103'
const CHROMIUM = process.env.CHROMIUM_PATH ?? '/tmp/pw-browsers/chromium-1217/chrome-linux/chrome'

const browser = await chromium.launch({
  executablePath: CHROMIUM,
  args: [
    '--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
    '--disable-blink-features=AutomationControlled',
  ],
})

const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
// The first-visit onboarding tour covers the page; this probe is about the
// recording, so the tour is marked as seen. `psalter-score-mode` chooses the
// view, so the probe can ask for the Lyrics view, where the mini bar is
// mounted.
await page.addInitScript((view) => {
  window.localStorage.setItem('psalter.tour.initialDone', 'true')
  window.localStorage.setItem('psalter.tour.audioStepDone', 'true')
  window.localStorage.setItem('psalter.tour.swipeStepDone', 'true')
  window.localStorage.setItem('psalter_tour_v3', 'done')
  if (view) window.localStorage.setItem('psalter-score-mode', view)
}, process.env.PROBE_VIEW ?? '')

const failures = []
page.on('console', (m) => {
  if (m.type() === 'error') failures.push(m.text())
})
page.on('response', (r) => {
  if (r.status() >= 400) failures.push(`${r.status()} ${r.url()}`)
  if (r.url().includes('/api/recordings/health')) {
    r.text().then((t) => console.log('health answer:', t)).catch(() => {})
  }
})

await page.goto(URL, { waitUntil: 'networkidle' })

const report = { url: URL }

// The sing view's play button opens the mini bar.
const play = page.locator('[data-play-toggle]')
report.playButton = await play.count()
if (report.playButton) {
  await play.first().click()
  await page.waitForTimeout(4000)
}

// The bar opens on the tune's default source, which is the piano where the
// notation is approved. The recording is one tap away.
const toggle = page.locator('[data-audio-source-toggle]')
if ((await toggle.count()) && !(await page.locator('[data-recording-embed]').count())) {
  await toggle.first().click()
  await page.waitForTimeout(4000)
}

// The bar's recording slot: the SoundCloud embed, or — when it cannot play —
// the fallback, played in the very same slot.
report.soundcloudEmbed = await page.locator('[data-recording-embed]').count()
report.youtubeEmbed = await page.locator('[data-recording-embed][data-provider="youtube"]').count()
report.panelTrigger = await page.locator('[data-recording-panel-trigger]').count()
report.panel = await page.locator('[data-recording-panel]').count()
report.dialogs = await page.locator('[role="dialog"]').count()
report.miniBar = await page.locator('[data-play-mini-bar]').count()

report.embed = await page
  .locator('[data-recording-embed]')
  .first()
  .evaluate((el) => {
    const r = el.getBoundingClientRect()
    return {
      provider: el.getAttribute('data-provider'),
      src: el.getAttribute('src'),
      left: r.left,
      top: r.top,
      width: r.width,
      height: r.height,
    }
  })
  .catch(() => null)

report.barHeight = await page
  .locator('[data-play-mini-bar]')
  .first()
  .evaluate((el) => el.getBoundingClientRect().height)
  .catch(() => null)

// The lyrics must still be on the page: the fallback covers nothing.
report.lyricsVisible = await page.evaluate(() => {
  const el = document.querySelector('[data-notation-lyrics]')
  if (!el) return null
  const r = el.getBoundingClientRect()
  return r.width > 0 && r.height > 0
})

// The sing view's document must not scroll.
report.documentScroll = await page.evaluate(() => {
  const el = document.scrollingElement
  return el ? el.scrollHeight - el.clientHeight : null
})

// The fallback's box is the slot's own height, and 16:9.
report.aspectOk = report.embed
  ? Math.abs(report.embed.width / report.embed.height - 16 / 9) < 0.02
  : null

report.failures = failures
console.log(JSON.stringify(report, null, 2))

// Screenshots at the three widths the project checks every visual change
// at: phone, tablet, desktop.
const shotDir = process.env.PROBE_SHOTS
if (shotDir) {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.waitForTimeout(600)
    await page.screenshot({ path: `${shotDir}/recording-inline-${width}.png` })
  }
  console.log('screenshots written to', shotDir)
}

await browser.close()
