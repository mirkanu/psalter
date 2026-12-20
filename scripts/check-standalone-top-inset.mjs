// Check the top of the screen in the iOS installed app ("Add to Home Screen")
// and in a normal browser tab.
//
//   node scripts/check-standalone-top-inset.mjs <url>
//
// The installed app is emulated with iOS Safari's own `navigator.standalone`
// flag, defined before the page's scripts run. What it measures:
//   - the site header's computed padding-top — the site must reserve NO band
//     of its own (iOS draws the status bar and starts the web view below it,
//     so an empty strip at the top of the header is a shaded strip: issue
//     #247)
//   - the sing view's top bar's top edge against the header's bottom edge
//     (the top bar must not be hidden behind the header)
//   - the same, in a browser tab, where nothing may have changed
//
// The status bar itself cannot be emulated in Chromium, so this checks the
// site's side of the arrangement: the band it reserves is zero, and the
// chrome that stacks below the header is right.
//
// Prints one JSON line and exits non-zero if a check fails.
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
if (!url) {
  console.error("usage: node scripts/check-standalone-top-inset.mjs <url>");
  process.exit(2);
}

// The site must reserve no band of its own at the top of the screen.
const RESERVED_PX = 0;

const { chromium } = await loadPlaywright();

const browser = await chromium.launch({
  args: [
    "--user-agent=Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
    "--disable-blink-features=AutomationControlled",
  ],
});
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
});
const page = await context.newPage();

async function measure() {
  return await page.evaluate(() => {
    const header = document.querySelector("[data-site-header]");
    const topBar = document.querySelector("[data-singing-topbar]");
    const headerStyle = header
      ? getComputedStyle(header)
      : null;
    return {
      headerPaddingTop: headerStyle ? parseFloat(headerStyle.paddingTop) : null,
      headerBottom: header ? header.getBoundingClientRect().bottom : null,
      headerHeight: header ? header.getBoundingClientRect().height : null,
      topBarTop: topBar ? topBar.getBoundingClientRect().top : null,
      topBarHeight: topBar ? topBar.getBoundingClientRect().height : null,
    };
  });
}

// --- the installed app -----------------------------------------------------
// iOS Safari sets `navigator.standalone` on a home-screen web app. Chromium
// has no such flag, so it is defined here before the page's own scripts run.
await context.addInitScript(() => {
  Object.defineProperty(window.navigator, "standalone", {
    get: () => true,
    configurable: true,
  });
});
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);

const standalone = await measure();
const standaloneChecks = {
  // No band of the site's own: iOS draws the status bar, so the header must
  // not carry an empty strip (which reads as a shaded strip).
  noBandReserved:
    standalone.headerPaddingTop !== null &&
    standalone.headerPaddingTop <= RESERVED_PX + 0.5,
  topBarClearOfHeader:
    standalone.topBarTop === null ||
    standalone.headerBottom === null ||
    standalone.topBarTop >= standalone.headerBottom - 0.5,
};

// --- a normal browser tab --------------------------------------------------
// A fresh context, with no standalone flag at all.
const tabContext = await browser.newContext({
  viewport: { width: 390, height: 844 },
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
});
const tabPage = await tabContext.newPage();
await tabPage.goto(url, { waitUntil: "domcontentloaded" });
await tabPage.waitForTimeout(1000);

const tab = await tabPage.evaluate(() => {
  const header = document.querySelector("[data-site-header]");
  return {
    headerPaddingTop: header
      ? parseFloat(getComputedStyle(header).paddingTop)
      : null,
  };
});
await tabContext.close();
const tabChecks = {
  // A browser tab reserves only the device's own inset, which a desktop
  // browser reports as none — so nothing is added.
  noExtraSpaceReserved: tab.headerPaddingTop !== null && tab.headerPaddingTop <= 0.5,
};

await browser.close();

const ok = Object.values(standaloneChecks).every(Boolean) &&
  Object.values(tabChecks).every(Boolean);

console.log(
  JSON.stringify(
    {
      url,
      standalone: { ...standalone, reservedPaddingTop: RESERVED_PX, checks: standaloneChecks },
      browserTab: { ...tab, checks: tabChecks },
      ok,
    },
    null,
    2,
  ),
);

process.exit(ok ? 0 : 1);
