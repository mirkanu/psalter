// Establish what the Stanza Selector's verse-range field does, and that the
// top bar's selection label reopens it.
//
//   node scripts/probe-stanza-range.mjs <url>
//
// Reports:
//
//   - what the field says as a range is typed
//   - that the stanzas it resolves to are marked and can be chosen
//   - that the top bar's selection label reopens the selector with the
//     current selection shown as selected

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";
const shots = process.argv[3] ?? "/tmp/stanza-shots";

const browser = await chromium.launch();
const context = await browser.newContext({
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

// 1. The verse-range field, in the selector opened from the listing.
await page.goto(`${url}/psalms`, { waitUntil: "networkidle" });
await page.waitForTimeout(1200);
await page.locator("[data-psalm-box]").first().click();
await page.waitForTimeout(1500);

const field = page.getByLabel("Verse range");
await field.fill("1-3");
await page.waitForTimeout(500);
report.interpretation = (await page.locator("[data-stanza-interpretation]").textContent())?.trim();
report.resolvedBoxes = await page
  .locator("[data-stanza-resolved]")
  .evaluateAll((els) => els.map((e) => e.getAttribute("data-stanza-index")));
await page.screenshot({ path: `${shots}/range-resolved.png` });

await page.getByRole("button", { name: /Choose these stanzas/ }).click();
await page.waitForTimeout(300);
report.pressedAfterChoosing = await page
  .locator("[data-stanza-index]")
  .evaluateAll((els) =>
    els.filter((e) => e.getAttribute("aria-pressed") === "true").map((e) => e.getAttribute("data-stanza-index")),
  );

// 2. A range that names no verse in the psalm.
await field.fill("40-50");
await page.waitForTimeout(500);
report.noSuchVerses = (await page.locator("[data-stanza-interpretation]").textContent())?.trim();
report.applyOfferedForNoSuchVerses = await page
  .getByRole("button", { name: /Choose these stanzas/ })
  .count();

// 3. Text that is not a range.
await field.fill("abc");
await page.waitForTimeout(500);
report.notARange = (await page.locator("[data-stanza-interpretation]").textContent())?.trim();

// 4. The top bar's label reopens the selector, with the current selection.
await page.goto(`${url}/psalms/1?stanzas=2,5`, { waitUntil: "networkidle" });
await page.waitForTimeout(2500);
report.labelOnThePsalm = (await page.locator("[data-tour-target='stanza-selection']").textContent())?.trim();
await page.locator("[data-tour-target='stanza-selection']").click();
await page.waitForTimeout(1000);
report.reopenedTitle = (await page.locator("[data-slot='dialog-title']").textContent())?.trim();
report.pressedOnReopen = await page
  .locator("[data-stanza-index]")
  .evaluateAll((els) =>
    els.filter((e) => e.getAttribute("aria-pressed") === "true").map((e) => e.getAttribute("data-stanza-index")),
  );
await page.screenshot({ path: `${shots}/reopened-from-top-bar.png` });

await browser.close();
console.log(JSON.stringify(report, null, 2));
