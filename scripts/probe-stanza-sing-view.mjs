// Establish what the sing view's own psalm picker does, and what the sing
// view shows for a selection.
//
//   node scripts/probe-stanza-sing-view.mjs <url>
//
// Reports:
//
//   - that picking a psalm in the sing view's picker opens the Stanza
//     Selector, and that the psalm is not opened until the visitor chooses
//   - that a selection narrows what the sing view shows
//   - that the top bar's label names the selection

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";
const shots = process.argv[3] ?? "/tmp/stanza-shots";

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

// 1. The sing view's psalm picker opens the selector.
await page.goto(`${url}/psalms/1`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);

// The picker's trigger is the psalm name in the top bar.
await page.locator("[data-tour-target='psalm-label']").click();
await page.waitForTimeout(1500);
report.pickerOpened = await page.locator("[data-slot='dialog-title']").textContent();

// Choose a psalm from the picker — the selector should open for it, and
// the psalm should not be opened yet.
await page.locator("[data-psalm-box]").nth(1).click();
await page.waitForTimeout(2000);
report.selectorTitle = await page
  .locator("[data-slot='dialog-title']")
  .textContent()
  .catch(() => null);
report.stillOnPsalm1 = /\/psalms\/1$/.test(page.url()) || /\/psalms\/1\?/.test(page.url());
await page.screenshot({ path: `${shots}/picker-opens-selector.png` });

// 2. Choosing stanzas opens the psalm with them.
const boxes = page.locator("[data-verse-index]");
if ((await boxes.count()) > 0) {
  await boxes.nth(0).click();
  await page.waitForTimeout(200);
  await page.getByRole("button", { name: /^Sing \d+ verse/ }).click();
  await page.waitForTimeout(2500);
  report.urlAfterChoosing = page.url();
  report.labelAfterChoosing = (await page
    .locator("[data-tour-target='stanza-selection']")
    .textContent())?.trim();
}

// 3. What the sing view shows, with and without a selection.
for (const [name, suffix] of [
  ["all", ""],
  ["selected", "?stanzas=2,5"],
]) {
  await page.goto(`${url}/psalms/1${suffix}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2500);
  report[name] = {
    label: (await page.locator("[data-tour-target='stanza-selection']").textContent())?.trim(),
    counter: (await page.locator("[data-stanzas-indicator]").textContent())?.trim(),
    systems: await page.locator("svg").count(),
  };
  await page.screenshot({ path: `${shots}/sing-${name}.png` });
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
