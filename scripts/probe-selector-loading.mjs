// Two things that only show up live: the placeholder boxes while the verse
// labels are loading, and the comma that a numeric keypad does not have.
//
//   node scripts/probe-selector-loading.mjs <url>

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";
const shots = process.argv[3] ?? "/tmp/stanza-shots";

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
  window.localStorage.setItem("psalter-score-mode", "staff");
  window.localStorage.setItem("psalter.tour.initialDone", "true");
  window.localStorage.setItem("psalter.tour.audioStepDone", "true");
  window.localStorage.setItem("psalter.tour.swipeStepDone", "true");
  window.localStorage.setItem("psalter.tour.tuneFitStepDone", "true");
  window.localStorage.setItem("psalter.tour.stanzaStepDone", "true");
});

const report = { url };

// The verse labels are made to take two seconds.
await page.route("**/api/psalms/*/stanzas*", async (route) => {
  await new Promise((r) => setTimeout(r, 2000));
  await route.continue();
});

await page.goto(`${url}/psalms`, { waitUntil: "domcontentloaded" });
await page.evaluate(() => {
  document.querySelector('[aria-label="Psalm 1"]')?.click();
});
await page.waitForTimeout(600);

report.skeletonsWhileLoading = await page.evaluate(
  () => document.querySelectorAll("[data-verse-skeleton]").length,
);
report.realBoxesWhileLoading = await page.evaluate(
  () => document.querySelectorAll("[data-verse-index]").length,
);
await page.screenshot({ path: `${shots}/selector-loading-390.png` });

await page.waitForTimeout(2200);
report.skeletonsAfterLoading = await page.evaluate(
  () => document.querySelectorAll("[data-verse-skeleton]").length,
);
report.realBoxesAfterLoading = await page.evaluate(
  () => document.querySelectorAll("[data-verse-index]").length,
);

// The comma and the dash, from the buttons beside the field.
await page.getByRole("button", { name: /Insert a dash/i }).click();
await page.getByRole("button", { name: /Insert a comma/i }).click();
report.fieldAfterButtons = await page
  .locator("#verse-range")
  .inputValue();
report.interpretationAfterButtons = (
  await page.locator("[data-verse-interpretation]").textContent()
)?.trim();

await page.screenshot({ path: `${shots}/selector-typed-390.png` });

await browser.close();
console.log(JSON.stringify(report, null, 2));
