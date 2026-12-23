// Check the sing view's lyrics with the syllable split on and off, at every
// width the project cares about and in every view mode.
//
//   node scripts/probe-lyrics-syllables.mjs <url> [shots-dir]
//
// The invariant is the one the mobile-first layout depends on: the lyrics
// block is centred in its parent — `block.mid === parent.mid` — for
// `.lyrics-block` and `.lyrics-subtitle`, in the lyrics, staff-split,
// solfege-split and staff view modes, at 390, 768 and 1440 px.
//
// The split changes the width of the words ("shep-herd" is longer than
// "shepherd"), so the centring has to be checked with it on as well as off.
//
// The screenshots it writes are the evidence for the change's task 6.2.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "http://127.0.0.1:3020"
const shots = process.argv[3] ?? "/home/gsd/.cache/scratch/syllables-shots"
const psalm = process.argv[4] ?? "/psalms/23"

const widths = [
  { name: "390", width: 390, height: 844 },
  { name: "768", width: 768, height: 1024 },
  { name: "1440", width: 1440, height: 900 },
]

const viewModes = ["lyrics", "staff-split", "solfege-split", "staff"]

const browser = await chromium.launch()

/** The centring invariant, measured in the page. */
async function measureCentring(page) {
  return page.evaluate(() => {
    const mid = (el) => {
      const r = el.getBoundingClientRect()
      return r.left + r.width / 2
    }
    const out = []
    for (const selector of [".lyrics-block", ".lyrics-subtitle"]) {
      const block = document.querySelector(selector)
      if (!block) {
        out.push({ selector, present: false })
        continue
      }
      const parent = block.parentElement
      out.push({
        selector,
        present: true,
        blockMid: mid(block),
        parentMid: parent ? mid(parent) : null,
        centred: parent ? Math.abs(mid(block) - mid(parent)) < 1 : null,
        text: (block.textContent ?? "").slice(0, 60),
      })
    }
    return out
  })
}

/** The first lyric line, as printed. */
async function firstLyricLine(page) {
  return page.evaluate(() => {
    const el = document.querySelector(".verse-text")
    return el ? (el.textContent ?? "") : null
  })
}

async function newPage(width, height, viewMode, syllables) {
  const context = await browser.newContext({
    extraHTTPHeaders: cloudflareAccessHeaders(),
    viewport: { width, height },
    userAgent:
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
    args: ["--disable-blink-features=AutomationControlled"],
  })
  const page = await context.newPage()
  await page.addInitScript(
    ([mode, on]) => {
      window.localStorage.setItem("psalter-score-mode", mode)
      window.localStorage.setItem("psalter-lyrics-syllables", on ? "on" : "off")
      window.localStorage.setItem("psalter.tour.initialDone", "true")
      window.localStorage.setItem("psalter.tour.audioStepDone", "true")
      window.localStorage.setItem("psalter.tour.swipeStepDone", "true")
      window.localStorage.setItem("psalter.tour.tuneFitStepDone", "true")
      window.localStorage.setItem("psalter.tour.stanzaStepDone", "true")
    },
    [viewMode, syllables],
  )
  return { context, page }
}

const report = { url: `${url}${psalm}`, widths: {} }
let failures = 0

for (const { name, width, height } of widths) {
  report.widths[name] = {}
  for (const viewMode of viewModes) {
    report.widths[name][viewMode] = {}
    for (const syllables of [false, true]) {
      const { context, page } = await newPage(width, height, viewMode, syllables)
      await page.goto(`${url}${psalm}`, { waitUntil: "networkidle" })
      await page.waitForTimeout(1200)
      const centring = await measureCentring(page)
      const line = await firstLyricLine(page)
      const key = syllables ? "split" : "plain"
      report.widths[name][viewMode][key] = { centring, firstLyricLine: line }
      for (const entry of centring) {
        if (entry.present && entry.centred === false) {
          failures += 1
          console.log(
            `  NOT CENTRED  ${name}px ${viewMode} ${key}: ${entry.selector} ` +
              `block ${entry.blockMid?.toFixed(1)} vs parent ${entry.parentMid?.toFixed(1)}`,
          )
        }
      }
      await page.screenshot({
        path: `${shots}/psalm23-${name}-${viewMode}-${key}.png`,
        fullPage: false,
      })
      await context.close()
    }
  }
}

await browser.close()

console.log(JSON.stringify(report, null, 1))
console.log(failures === 0 ? "CENTRING OK at every width and view mode." : `${failures} FAILURES`)
process.exit(failures === 0 ? 0 : 1)
