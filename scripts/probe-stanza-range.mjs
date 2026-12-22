// Establish what the Stanza Selector's verse-range field does, and that the
// top bar's selection label reopens it.
//
//   node scripts/probe-stanza-range.mjs <url>
//
// Reports:
//
//   - what the field says as a range is typed
//   - that the stanzas it resolves to are marked
//   - that choosing the range opens the psalm, with the choice in the query
//   - that a range naming no verse in the psalm is reported as such
//   - that the top bar's selection label reopens the selector with the
//     current selection shown as selected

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

// 1. The verse-range field, in the selector opened from the listing.
await page.goto(`${url}/psalms`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await page.locator("[data-psalm-box]").first().click();
await page.waitForTimeout(1500);

const field = page.getByLabel("Verse range");
await field.fill("1-3");
await page.waitForTimeout(500);
report.interpretation = (await page.locator("[data-verse-interpretation]").textContent())?.trim();
report.resolvedBoxes = await page
  .locator("[data-verse-resolved]")
  .evaluateAll((els) => els.map((e) => e.getAttribute("data-verse-index")));
await page.screenshot({ path: `${shots}/range-resolved.png` });

// 2. The dash and the comma keep the field focused — and so the keyboard.
//    (The field is emptied first: the buttons append, so a range already
//    typed would become "1-3-", which is not a range.)
await field.fill("");
await field.click();
await page.waitForTimeout(300);
await page.getByRole("button", { name: /Insert a dash/ }).click();
await page.waitForTimeout(200);
report.fieldFocusedAfterDash = await page.evaluate(
  () => document.activeElement?.id === "verse-range",
);
report.fieldValueAfterDash = await field.inputValue();
await field.fill("1-3");
await page.waitForTimeout(500);

// 3. Choosing the range opens the psalm, with the choice in the query.
await page.getByRole("button", { name: /Choose these verses/ }).click();
await page.waitForTimeout(2500);
report.urlAfterChoosing = page.url();
report.selectorStillOpen = await page
  .locator('[data-slot="dialog-content"]')
  .count();
report.labelOnThePsalm = (
  await page.locator("[data-tour-target='stanza-selection']").textContent()
)?.trim();
await page.screenshot({ path: `${shots}/range-chosen.png` });

// 4. A range that names no verse in the psalm, and text that is not a range.
await page.goto(`${url}/psalms`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await page.locator("[data-psalm-box]").first().click();
await page.waitForTimeout(1500);
await page.getByLabel("Verse range").fill("40-50");
await page.waitForTimeout(500);
report.noSuchVerses = (
  await page.locator("[data-verse-interpretation]").textContent()
)?.trim();
report.applyOfferedForNoSuchVerses = await page
  .getByRole("button", { name: /Choose these verses/ })
  .count();
await page.getByLabel("Verse range").fill("abc");
await page.waitForTimeout(500);
report.notARange = (
  await page.locator("[data-verse-interpretation]").textContent()
)?.trim();

// 5. The top bar's label reopens the selector, with the current selection.
await page.goto(`${url}/psalms/1?stanzas=2,5`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
report.labelOnThePsalm = (
  await page.locator("[data-tour-target='stanza-selection']").textContent()
)?.trim();
await page.locator("[data-tour-target='stanza-selection']").click();
await page.waitForTimeout(1000);
report.reopenedTitle = (
  await page.locator("[data-slot='dialog-title']").textContent()
)?.trim();
report.pressedOnReopen = await page
  .locator("[data-verse-index]")
  .evaluateAll((els) =>
    els
      .filter((e) => e.getAttribute("aria-pressed") === "true")
      .map((e) => e.getAttribute("data-verse-index")),
  );
await page.screenshot({ path: `${shots}/reopened-from-top-bar.png` });

await browser.close();
console.log(JSON.stringify(report, null, 2));
