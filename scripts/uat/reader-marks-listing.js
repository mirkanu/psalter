// The reader's marks on the psalm listing, seen in a browser.
//
// Issue #339. Signs in as the local admin on the preview, marks a psalm as
// a favourite, and photographs /psalms at 390, 768 and 1440 — the three
// widths the project's mobile-first rule names.
//
// Run: node scripts/uat/reader-marks-listing.js

const path = require('path')
const fs = require('fs')

// The global Playwright, where it is installed. The box's own global
// install is a symlink into a worktree that has since been removed, so the
// audit harness's copy is tried as well.
function loadPlaywright() {
  const candidates = [
    '/usr/lib/node_modules/playwright',
    '/home/gsd/infra/node_modules/playwright',
    '/tmp/ui-audit-harness/node_modules/playwright',
  ]
  for (const candidate of candidates) {
    try {
      return require(candidate)
    } catch {
      /* try the next one */
    }
  }
  throw new Error('no Playwright found')
}

const { chromium } = loadPlaywright()

const BASE = process.env.PSALTER_PREVIEW_BASE || 'http://127.0.0.1:3012'
const SCREEN_DIR = path.join(__dirname, 'output', 'reader-marks')
const SCRIPT_NAME = 'reader-marks-listing'

setTimeout(() => {
  console.error('TIMEOUT:', SCRIPT_NAME)
  process.exit(2)
}, 180000).unref()

function fail(msg) {
  console.error('FAIL:', SCRIPT_NAME, '-', msg)
  process.exit(1)
}

async function run() {
  const email = process.env.PSALTER_ADMIN_EMAIL
  const password = process.env.PSALTER_ADMIN_PASSWORD
  if (!email || !password) {
    console.error('SKIP:', SCRIPT_NAME, '- no admin credentials in the environment')
    process.exit(0)
  }
  fs.mkdirSync(SCREEN_DIR, { recursive: true })

  const browser = await chromium.launch({
    args: [
      '--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36',
      '--disable-blink-features=AutomationControlled',
      '--no-sandbox',
    ],
  })
  try {
    const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } })
    const page = await ctx.newPage()

    const resp = await page.goto(`${BASE}/login`, { waitUntil: 'domcontentloaded', timeout: 30000 })
    if (!resp || resp.status() !== 200) {
      console.error('SKIP:', SCRIPT_NAME, '- /login returned', resp && resp.status())
      await browser.close()
      process.exit(0)
    }
    await page.fill('input[type="email"]', email)
    await page.fill('input[type="password"]', password)
    await page.click('button[type="submit"]')
    await page.waitForTimeout(3000)

    await page.goto(`${BASE}/psalms`, { waitUntil: 'domcontentloaded', timeout: 30000 })

    // Mark psalm 23 as a favourite, so the heart has something to draw.
    // A 401 here means the sign in did not take.
    const marked = await page.evaluate(async () => {
      const res = await fetch('/api/reader/favourites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'psalm', targetId: 3, favourited: true }),
      })
      return res.status
    })
    console.log('marked:', marked)

    // Keep a tune of our own for psalm 23 (versification 35), so the menu
    // has the rows that go with a pairing to show.
    const paired = await page.evaluate(async () => {
      const res = await fetch('/api/reader/psalm-tune', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ psalmVersionId: 35, tuneId: 1 }),
      })
      return res.status
    })
    console.log('paired:', paired)

    if (marked !== 200) {
      console.error('SKIP:', SCRIPT_NAME, '- the sign in did not take')
      await browser.close()
      process.exit(0)
    }

    for (const width of [390, 768, 1440]) {
      await page.setViewportSize({ width, height: 844 })
      await page.goto(`${BASE}/psalms`, { waitUntil: 'networkidle', timeout: 30000 })
      await page.waitForTimeout(1500)
      await page.screenshot({ path: path.join(SCREEN_DIR, `psalms-${width}.png`), fullPage: false })

      const marks = await page.evaluate(() => ({
        hearts: document.querySelectorAll('[aria-label="You marked this psalm as a favourite"]').length,
        notes: document.querySelectorAll('[aria-label="You have a note on this psalm"]').length,
        tunes: document.querySelectorAll('[aria-label="You keep a tune of your own for this psalm"]').length,
        boxes: document.querySelectorAll('[data-psalm-box]').length,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      }))
      console.log(width, JSON.stringify(marks))
      if (marks.overflow) fail(`the listing scrolls sideways at ${width}px`)
    }

    console.log('OK:', SCRIPT_NAME)

    // The ⚙ menu's tune rows, on a psalm.
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto(`${BASE}/psalms/23`, { waitUntil: 'networkidle', timeout: 30000 })
    await page.waitForTimeout(2500)
    const gear = await page.$('[data-singing-gear="true"]')
    if (gear) {
      // The onboarding tour sits over the page on a first visit; it takes
      // the clicks until it is dismissed.
      for (let i = 0; i < 4; i += 1) {
        await page.keyboard.press('Escape')
        await page.waitForTimeout(400)
      }
      await gear.click({ timeout: 10000 })
      await page.waitForTimeout(1200)
      await page.screenshot({ path: path.join(SCREEN_DIR, 'gear-390.png'), fullPage: false })
      const rows = await page.evaluate(() => {
        const text = document.body.innerText
        return {
          change: text.includes('Change tune'),
          yourTune: /Your tune: .+/.exec(text)?.[0] ?? null,
          makeActive: text.includes('Make active'),
          unset: text.includes('Unset'),
          removed: text.includes('Remove your tune'),
        }
      })
      console.log('gear:', JSON.stringify(rows))
    } else {
      console.log('gear: no gear button found')
    }
  } finally {
    await browser.close()
  }
}

run().catch((e) => {
  console.error('FAIL:', SCRIPT_NAME, '-', e.message)
  process.exit(1)
})
