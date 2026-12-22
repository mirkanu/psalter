// Establish what the Stanza Selector does, on the preview.
//
//   node scripts/probe-stanza-selector.mjs <url>
//
// Reports, for the psalm listing and for a psalm page:
//
//   - that tapping a psalm number opens the selector, not the psalm
//   - that the selector names the psalm and lists its stanzas
//   - that choosing stanzas opens the psalm with those stanzas, and that the
//     top bar's label names them
//   - that choosing All opens the psalm whole
//   - that the page counter reads "Page x/y" and not "Stanza x/y"
//
// The screenshots it writes are the evidence for the change's task 6.2, at
// 390, 768 and 1440 px.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";
const shots = process.argv[3] ?? "/tmp/stanza-shots";
const widths = [
  { name: "390", width: 390, height: 844 },
  { name: "768", width: 768, height: 1024 },
  { name: "1440", width: 1440, height: 900 },
];

const browser = await chromium.launch({ args: ["--disable-blink-features=AutomationControlled"] });

/** A fresh context per width, with the tour seen and the staff view on. */
async function newPage(width, height) {
  const context = await browser.newContext({ extraHTTPHeaders: cloudflareAccessHeaders(),
    viewport: { width, height },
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
  return { context, page };
}

const report = { url, widths: {} };

for (const { name, width, height } of widths) {
  const { context, page } = await newPage(width, height);
  const entry = {};

  // 1. The listing — tapping a psalm number opens the selector.
  await page.goto(`${url}/psalms`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);

  const tile = page.locator('[data-psalm-box]').first();
  await tile.click();
  await page.waitForTimeout(1500);

  entry.selectorOpened = await page.locator('[data-slot="dialog-title"]').count();
  entry.title = await page
    .locator('[data-slot="dialog-title"]')
    .first()
    .textContent()
    .catch(() => null);
  entry.stanzaBoxes = await page.locator("[data-verse-index]").count();
  entry.firstBoxLabel = await page
    .locator("[data-verse-index]")
    .first()
    .textContent()
    .catch(() => null);
  // The psalm itself has not been opened yet.
  entry.stillOnListing = page.url().includes("/psalms")
    ? !/\/psalms\/\d/.test(page.url())
    : true;

  await page.screenshot({ path: `${shots}/selector-${name}.png`, fullPage: false });

  // 2. Choose two stanzas and confirm — the psalm opens with them.
  const boxes = page.locator("[data-verse-index]");
  const count = await boxes.count();
  if (count > 1) {
    await boxes.nth(0).click();
    await boxes.nth(1).click();
    await page.waitForTimeout(300);
    await page.getByRole("button", { name: /^Sing \d+ verse/ }).click();
    await page.waitForTimeout(2500);

    entry.urlAfterChoosing = page.url();
    entry.selectionLabel = await page
      .locator("[data-tour-target='stanza-selection']")
      .first()
      .textContent()
      .catch(() => null);
    await page.screenshot({ path: `${shots}/chosen-${name}.png`, fullPage: false });
  }

  // 3. The counter reads pages.
  const counter = await page
    .locator("[data-stanzas-indicator]")
    .first()
    .textContent()
    .catch(() => null);
  entry.counter = counter?.trim() ?? null;

  // 4. All opens the psalm whole.
  await page.goto(`${url}/psalms`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);
  await page.locator("[data-psalm-box]").first().click();
  await page.waitForTimeout(1500);
  await page.getByRole("button", { name: /Sing all verses/ }).click();
  await page.waitForTimeout(2500);
  entry.urlAfterAll = page.url();
  entry.labelAfterAll = await page
    .locator("[data-tour-target='stanza-selection']")
    .first()
    .textContent()
    .catch(() => null);

  report.widths[name] = entry;
  await context.close();
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
