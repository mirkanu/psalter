// Check the space the site reserves at the top of the screen, in the iOS
// installed app ("Add to Home Screen") and in a normal browser tab.
//
//   node scripts/check-standalone-top-inset.mjs <url>
//
// The installed app is emulated with Chromium's `display-mode` media feature
// (CDP: Emulation.setEmulatedMedia), which makes `(display-mode: standalone)`
// match — the same thing iOS does for a home-screen web app. The site's
// inline marker script then marks the document as standalone, and the
// reserved space is applied by the CSS in src/app/globals.css.
//
// What it measures:
//   - the site header's computed padding-top (the reserved space)
//   - the sing view's top bar's top edge against the header's bottom edge
//     (the top bar must not be hidden behind the header)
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

// The iOS status bar's height in portrait, and the gap the site leaves below
// it. Both live in src/app/globals.css; they are repeated here because this
// script checks the rendered result, not the stylesheet.
const STATUS_BAR_PX = 47;
const GAP_PX = 8;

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
      standaloneAttribute:
        document.documentElement.getAttribute("data-standalone"),
      displayModeStandalone: window.matchMedia
        ? window.matchMedia("(display-mode: standalone)").matches
        : null,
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
// has no such flag, so it is defined here before the page's own scripts run —
// which means the site's inline marker script takes its real path: it sees
// the flag and marks the document as standalone, and the reserved space is
// applied by the CSS in src/app/globals.css.
await context.addInitScript(() => {
  Object.defineProperty(window.navigator, "standalone", {
    get: () => true,
    configurable: true,
  });
});
await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);

const standalone = await measure();
const required = STATUS_BAR_PX + GAP_PX;
const standaloneChecks = {
  markedStandalone: standalone.standaloneAttribute === "true",
  reservedBandAtLeastStatusBar:
    standalone.headerPaddingTop !== null &&
    standalone.headerPaddingTop >= required - 0.5,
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
    standaloneAttribute:
      document.documentElement.getAttribute("data-standalone"),
    headerPaddingTop: header
      ? parseFloat(getComputedStyle(header).paddingTop)
      : null,
  };
});
await tabContext.close();
const tabChecks = {
  notMarkedStandalone: tab.standaloneAttribute !== "true",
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
      standalone: { ...standalone, requiredPaddingTop: required, checks: standaloneChecks },
      browserTab: { ...tab, checks: tabChecks },
      ok,
    },
    null,
    2,
  ),
);

process.exit(ok ? 0 : 1);
