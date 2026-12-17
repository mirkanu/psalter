/**
 * find-tune-recordings — look for a recording of a tune anywhere on
 * SoundCloud.
 *
 * The congregation has no SoundCloud account of its own: every recording
 * the site offers is somebody else's upload, and nineteen of them have been
 * deleted or made private by their hosts. When a recording goes, the site's
 * answer is another recording of the same tune.
 *
 * Looking only at the accounts the site already links to misses recordings
 * on accounts it has never touched, so this searches SoundCloud itself (the
 * search page, which reaches every track on the service) and judges the
 * results by their **title** — the account, the folder and the file
 * extension are all noise.
 *
 * Every candidate is checked twice more: that SoundCloud's oEmbed endpoint
 * resolves it, and that the title names the tune.
 *
 * Usage:
 *   npx tsx scripts/find-tune-recordings.ts "Kingsfold"
 *   npx tsx scripts/find-tune-recordings.ts "Kingsfold" --candidates
 *
 * `--candidates` prints every candidate the search returned, with the
 * verdict, so that a person can look at what was rejected as well as what
 * was accepted.
 */

import { checkSoundcloudUrl, soundcloudTitleMatches } from '../src/lib/soundcloud-urls'

/** Chromium's user agent — SoundCloud serves a different page to other clients. */
const UA =
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36'

/** Where the browser is. Overridable, because it is not always in /tmp. */
const CHROME =
  process.env.CHROMIUM_PATH ?? '/tmp/pw-browsers/chromium-1217/chrome-linux/chrome'

interface Candidate {
  url: string
  title: string
  resolves: boolean
  namesTheTune: boolean
}

/**
 * Loads Playwright.
 *
 * Playwright is a tool on this box, not a dependency of the site: the
 * project's type check declares its shape (types/playwright.d.ts) rather
 * than installing it, because its own types are large enough to cost the
 * type check its memory. So the module is loaded from where it is
 * installed — the global one — and from the project itself if it is there.
 */
async function loadPlaywright(): Promise<typeof import('playwright')> {
  const candidates = [
    'playwright',
    // Where the box keeps it: the global npm root, and the infra tree.
    '/usr/lib/node_modules/playwright/index.js',
    '/home/gsd/infra/node_modules/playwright/index.js',
  ]
  let lastError: unknown
  for (const candidate of candidates) {
    try {
      const loaded = (await import(candidate)) as {
        chromium?: unknown
        default?: { chromium?: unknown }
      }
      // A CommonJS module imported from ESM arrives on `default`.
      if (loaded.chromium) return loaded as typeof import('playwright')
      if (loaded.default?.chromium) {
        return loaded.default as unknown as typeof import('playwright')
      }
    } catch (err) {
      lastError = err
    }
  }
  throw new Error(
    `playwright could not be loaded (tried ${candidates.join(', ')}): ${
      lastError instanceof Error ? lastError.message : String(lastError)
    }`,
  )
}

async function search(soundcloud: string, query: string): Promise<{ url: string; title: string }[]> {
  const { chromium } = await loadPlaywright()
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: [`--user-agent=${UA}`, '--disable-blink-features=AutomationControlled', '--no-sandbox'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
    await page.goto(`https://soundcloud.com/search?q=${encodeURIComponent(query)}`, {
      waitUntil: 'domcontentloaded',
    })
    await page.waitForTimeout(4000)
    // The results load more as the page is scrolled.
    for (let i = 0; i < 4; i++) {
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForTimeout(1200)
    }
    const found: { url: string; title: string }[] = await page.evaluate(() => {
      const out: { url: string; title: string }[] = []
      for (const a of Array.from(
        document.querySelectorAll('a.sc-link-primary[href^="/"]'),
      )) {
        const href = a.getAttribute('href')
        const title = ((a as HTMLElement).innerText || '').replace(/\n+/g, ' ').trim()
        if (href && href.split('/').length === 3 && title) {
          out.push({ url: `https://soundcloud.com${href}`, title })
        }
      }
      return out
    })
    const seen = new Set<string>()
    return found.filter((f: { url: string; title: string }) => !seen.has(f.url) && seen.add(f.url))
  } finally {
    await browser.close()
  }
}

async function main() {
  const args = process.argv.slice(2)
  const showAll = args.includes('--candidates')
  const queries = args.filter((a) => !a.startsWith('--'))
  if (queries.length === 0) {
    console.error('Usage: npx tsx scripts/find-tune-recordings.ts "<tune name>" [--candidates]')
    process.exit(1)
  }

  for (const tune of queries) {
    console.log(`\n=== ${tune}`)
    const raw = await search('soundcloud', `${tune} psalm`)
    const candidates: Candidate[] = []
    for (const r of raw) {
      const check = await checkSoundcloudUrl(tune, r.url)
      candidates.push({
        ...r,
        resolves: check.ok,
        namesTheTune: check.ok && soundcloudTitleMatches(tune, check.title ?? r.title),
      })
    }
    const good = candidates.filter((c) => c.resolves && c.namesTheTune)
    const shown = showAll ? candidates : good
    for (const c of shown) {
      const verdict = !c.resolves ? 'does not resolve' : c.namesTheTune ? 'names the tune' : 'names another piece'
      console.log(`  ${verdict.padEnd(18)} ${c.url}\t${c.title}`)
    }
    if (!showAll) {
      console.log(
        good.length === 0
          ? `  No recording of ${tune} found on SoundCloud.`
          : `  ${good.length} recording(s) of ${tune}.`,
      )
    }
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
