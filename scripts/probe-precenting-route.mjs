// Establish what the precenting route does to the sing view's scrolling.
//
//   node scripts/probe-precenting-route.mjs <url> <setId> <pos>
//
// The precenting route is de-auth-gated, so the real route can be opened and
// measured: the green bar, the sing view's region, and the scroll region
// inside it.
//
// The same psalm is also opened on its own page, for comparison: the two
// differ by the bar and by the region's height, and the scroll region's
// behaviour is what matters.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";
const setId = process.argv[3] ?? "27";
const pos = process.argv[4] ?? "1";

const browser = await chromium.launch({ args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({ extraHTTPHeaders: cloudflareAccessHeaders(),
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
});
const page = await context.newPage();
await page.addInitScript(() => {
  for (const k of [
    "initialDone",
    "audioStepDone",
    "swipeStepDone",
    "tuneFitStepDone",
    "stanzaStepDone",
  ]) {
    window.localStorage.setItem("psalter.tour." + k, "true");
  }
});

const measure = () =>
  page.evaluate(() => {
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        height: Math.round(r.height),
      };
    };
    const canScroll = (el) => {
      if (!el) return null;
      const before = el.scrollTop;
      el.scrollTop = 99999;
      const after = el.scrollTop;
      el.scrollTop = before;
      return after > 0;
    };
    const describe = (el) =>
      el
        ? {
            ...rect(el),
            overflowY: getComputedStyle(el).overflowY,
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
            canScroll: canScroll(el),
          }
        : null;

    const main = document.querySelector("main[data-notation-region]");
    const viewarea = document.querySelector("[data-notation-viewarea]");
    const lyricsScroll = document.querySelector("[data-lyrics-scroll]");
    const notationSlot = document.querySelector("[data-notation-slot]");
    const bar = document.querySelector("[data-precenting-bar]");

    return {
      viewport: window.innerHeight,
      bar: rect(bar),
      barText: bar?.textContent?.trim() ?? null,
      main: rect(main),
      mainHeight: main ? getComputedStyle(main).height : null,
      viewarea: describe(viewarea),
      lyricsScroll: describe(lyricsScroll),
      notationSlot: describe(notationSlot),
      lyricsBlocks: document.querySelectorAll(".lyrics-block").length,
      documentScrollHeight: document.documentElement.scrollHeight,
      documentScrollTop: document.documentElement.scrollTop,
    };
  });

const report = { url, setId, pos };

await page.goto(`${url}/precent/${setId}/sing/${pos}`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);
report.precentingRoute = await measure();
await page.screenshot({ path: "/tmp/stanza-shots/precenting-route.png" });

// The same psalm on its own page.
const psalmId = await page.evaluate(() => {
  const link = document.querySelector('a[href^="/psalms/"]');
  const m = link?.getAttribute("href")?.match(/\/psalms\/(\d+)/);
  return m ? m[1] : null;
});
if (psalmId) {
  await page.goto(`${url}/psalms/${psalmId}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(3000);
  report.psalmPage = await measure();
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
