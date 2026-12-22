// Establish what the skip-in-future preference does.
//
//   node scripts/probe-stanza-skip.mjs <url>
//
// Reports that a visitor who has chosen to skip the selector gets the psalm
// directly from the listing, and that the selector is still reachable from
// the top bar's label — where the preference can be undone.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";

const browser = await chromium.launch();
const context = await browser.newContext({ extraHTTPHeaders: cloudflareAccessHeaders(),
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
});
const page = await context.newPage();
await page.addInitScript(() => {
  window.localStorage.setItem("psalter-score-mode", "staff");
  window.localStorage.setItem("psalter.tour.initialDone", "true");
  window.localStorage.setItem("psalter.tour.audioStepDone", "true");
  window.localStorage.setItem("psalter.tour.swipeStepDone", "true");
  window.localStorage.setItem("psalter.tour.tuneFitStepDone", "true");
  window.localStorage.setItem("psalter.tour.stanzaStepDone", "true");
});

const report = { url };

// 1. The visitor ticks the box, and the preference is stored.
await page.goto(`${url}/psalms`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await page.locator("[data-psalm-box]").first().click();
await page.waitForTimeout(1500);
await page.getByRole("checkbox").click();
await page.waitForTimeout(300);
report.stored = await page.evaluate(() =>
  window.localStorage.getItem("psalter.stanzaSelector.skip"),
);

// 2. The next tap on a psalm number opens the psalm directly.
await page.keyboard.press("Escape");
await page.waitForTimeout(600);
await page.goto(`${url}/psalms`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await page.locator("[data-psalm-box]").first().click();
await page.waitForTimeout(2500);
report.urlAfterSkipping = page.url();
report.selectorOpened = await page.locator("[data-slot='dialog-title']").count();

// 3. The selector is still reachable from the top bar, where the preference
//    can be undone.
await page.locator("[data-tour-target='stanza-selection']").click();
await page.waitForTimeout(1200);
report.reachableFromTopBar = await page
  .locator("[data-slot='dialog-title']")
  .textContent()
  .catch(() => null);
report.checkboxStillTicked = await page
  .getByRole("checkbox")
  .evaluate((el) => el.getAttribute("data-checked") !== null)
  .catch(() => null);

await browser.close();
console.log(JSON.stringify(report, null, 2));
