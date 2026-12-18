// Measure whether a page's *document* scrolls, and what scrolls instead.
//
//   node scripts/measure-document-scroll.mjs <url> [width] [height]
//
// Prints one JSON line: the URL, the viewport, the document's maximum scroll
// distance, and the elements that scroll their own content.
//
// This is the evidence behind the sing view's viewport contract — see
// `docs/research/visitor-workflows.md` §5. iOS Safari collapses its URL bar
// only when the *document* scrolls, so the question "does the document
// scroll?" is the question that decides whether the URL bar collapses.
//
// Playwright is not a dependency of this repository. The script looks for it
// in the usual places and fails with a clear message if it cannot find it.

import { createRequire } from "node:module";

const PLAYWRIGHT_CANDIDATES = [
  "playwright",
  "/home/gsd/infra/node_modules/playwright/index.mjs",
  "/usr/lib/node_modules/playwright/index.mjs",
  "/usr/local/lib/node_modules/playwright/index.mjs",
];

async function loadPlaywright() {
  const require = createRequire(import.meta.url);
  for (const candidate of PLAYWRIGHT_CANDIDATES) {
    try {
      if (candidate === "playwright") return require(candidate);
      return await import(candidate);
    } catch {
      /* try the next candidate */
    }
  }
  throw new Error(
    "playwright not found. Install it (npm i -g playwright) or point one of " +
      "the candidate paths in this script at an existing install.",
  );
}

const url = process.argv[2];
const width = Number(process.argv[3] ?? 390);
const height = Number(process.argv[4] ?? 844);

if (!url) {
  console.error("usage: node scripts/measure-document-scroll.mjs <url> [w] [h]");
  process.exit(2);
}

const { chromium } = await loadPlaywright();

const browser = await chromium.launch();
const context = await browser.newContext({
  viewport: { width, height },
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
});
const page = await context.newPage();
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);

const measured = await page.evaluate(async () => {
  const doc = document.documentElement;
  const before = window.scrollY;
  window.scrollTo(0, doc.scrollHeight);
  await new Promise((r) =>
    requestAnimationFrame(() => requestAnimationFrame(r)),
  );
  const after = window.scrollY;
  window.scrollTo(0, before);

  // The elements that scroll their own content, largest overflow first. On
  // the sing view this is the notation region; on a listing page it is the
  // document and there is no internal scroller at all.
  const scrollers = Array.from(document.querySelectorAll("*"))
    .filter((el) => {
      const s = getComputedStyle(el);
      return (
        /(auto|scroll)/.test(s.overflowY) && el.scrollHeight > el.clientHeight + 1
      );
    })
    .map((el) => ({
      tag: el.tagName.toLowerCase(),
      className: String(el.className).slice(0, 60),
      scrollHeight: el.scrollHeight,
      clientHeight: el.clientHeight,
      overflowPx: el.scrollHeight - el.clientHeight,
    }))
    .sort((a, b) => b.overflowPx - a.overflowPx)
    .slice(0, 3);

  return {
    documentScrollHeight: doc.scrollHeight,
    viewportHeight: window.innerHeight,
    viewportWidth: window.innerWidth,
    documentMaxScrollPx: Math.max(0, doc.scrollHeight - window.innerHeight),
    documentScrolledToPx: after,
    internalScrollers: scrollers,
  };
});

console.log(
  JSON.stringify({
    url,
    ...measured,
    // 8px is the threshold below which a document cannot meaningfully scroll.
    documentScrolls: measured.documentMaxScrollPx > 8,
  }),
);
await browser.close();
