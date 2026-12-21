// Probe the recording panel on the preview.
//
// The sing view's mini bar is 80 px tall, and a 16:9 YouTube embed does not
// fit it, so the recording is offered in a full-screen panel. This probe
// opens a psalm whose SoundCloud recording has been marked dead (a row in
// the development copy's recording_health table), checks that the bar offers
// the recording instead, opens the panel, and measures the panel and the
// sing view's document scroll.
//
// Usage: node scripts/probe-recording-panel.mjs [url]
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
// recording, so the tour is marked as seen. The sing view opens in the
// Legacy view for a fresh visitor, where the recording is rendered by the
// legacy embed rather than by the mini bar; `psalter-score-mode` chooses
// the view, so the probe can ask for the Lyrics view, where the mini bar
// is mounted.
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

// The bar's recording slot: either the SoundCloud embed, or the offer of
// the tune's other recording.
report.soundcloudEmbed = await page.locator('[data-recording-embed]').count()
report.panelTrigger = await page.locator('[data-recording-panel-trigger]').count()
report.miniBar = await page.locator('[data-play-mini-bar]').count()
report.playToggle = await page.locator('[data-play-toggle]').count()
report.triggerContext = await page
  .locator('[data-recording-panel-trigger]')
  .first()
  .evaluate((el) => el.parentElement?.outerHTML.slice(0, 800) ?? null)
  .catch(() => null)
report.barHeight = await page
  .locator('[data-play-mini-bar]')
  .first()
  .evaluate((el) => el.getBoundingClientRect().height)
  .catch(() => null)

// The sing view's document must not scroll.
report.documentScroll = await page.evaluate(() => {
  const el = document.scrollingElement
  return el ? el.scrollHeight - el.clientHeight : null
})

if (report.panelTrigger) {
  await page.locator('[data-recording-panel-trigger]').first().click()
  await page.waitForSelector('[data-recording-panel]', { timeout: 5000 })
  await page.waitForTimeout(1200)

  const panel = await page.locator('[data-recording-panel]').evaluate((el) => {
    const r = el.getBoundingClientRect()
    const embed = el.querySelector('iframe')
    const er = embed ? embed.getBoundingClientRect() : null
    return {
      panel: { top: r.top, left: r.left, width: r.width, height: r.height },
      embed: er ? { top: er.top, left: er.left, width: er.width, height: er.height } : null,
      src: embed ? embed.getAttribute('src') : null,
      disclaimer: el.querySelector('[data-recording-disclaimer]')?.textContent ?? null,
      barDisclaimer: document.querySelector('[data-audio-disclaimer]')?.textContent ?? null,
      panelHtml: el.innerHTML.slice(0, 600),
      viewport: { width: window.innerWidth, height: window.innerHeight },
    }
  })
  report.panel = panel
  report.embedFitsViewport =
    !!panel.embed &&
    panel.embed.left >= 0 &&
    panel.embed.top >= 0 &&
    panel.embed.left + panel.embed.width <= panel.viewport.width + 1 &&
    panel.embed.top + panel.embed.height <= panel.viewport.height + 1

  // Escape closes it.
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  report.panelClosedByEscape = (await page.locator('[data-recording-panel]').count()) === 0
}

// The sing view's document must still not scroll after the panel opened.
report.documentScrollAfter = await page.evaluate(() => {
  const el = document.scrollingElement
  return el ? el.scrollHeight - el.clientHeight : null
})

report.failures = failures
console.log(JSON.stringify(report, null, 2))

// Screenshots at the three widths the project checks every visual change
// at: phone, tablet, desktop — with the panel open and closed.
const shotDir = process.env.PROBE_SHOTS
if (shotDir) {
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 })
    await page.waitForTimeout(400)
    await page.screenshot({ path: `${shotDir}/panel-closed-${width}.png` })
    if ((await page.locator('[data-recording-panel-trigger]').count())) {
      await page.locator('[data-recording-panel-trigger]').first().click()
      await page.waitForSelector('[data-recording-panel]', { timeout: 5000 })
      await page.waitForTimeout(1000)
      await page.screenshot({ path: `${shotDir}/panel-open-${width}.png` })
      await page.keyboard.press('Escape')
      await page.waitForTimeout(400)
    }
  }
  console.log('screenshots written to', shotDir)
}

await browser.close()
