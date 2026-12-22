// Establish what the stanza selection does to the sing view's content, and
// what the page counter reads.
//
//   node scripts/probe-stanza-selection.mjs <url>
//
// Reports, for a psalm with and without a selection:
//
//   - how many stanzas the notation area shows
//   - what the top bar's selection label reads
//   - what the bottom bar's page counter reads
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

const browser = await chromium.launch();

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

/** How many stanzas the notation area is showing. */
async function countStanzas(page) {
  return page.evaluate(() => {
    const holders = Array.from(
      document.querySelectorAll("[data-verse-index], [data-lyrics-stanza], .lyrics-block"),
    );
    return holders.length;
  });
}

const report = { url, widths: {} };

for (const { name, width, height } of widths) {
  const { context, page } = await newPage(width, height);
  const entry = {};

  for (const [label, suffix] of [
    ["all", ""],
    ["selected", "?stanzas=2,5"],
  ]) {
    await page.goto(`${url}/psalms/1${suffix}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2500);

    const selectionLabel = await page
      .locator("[data-tour-target='stanza-selection']")
      .first()
      .textContent()
      .catch(() => null);
    const counter = await page
      .locator("[data-stanzas-indicator]")
      .first()
      .textContent()
      .catch(() => null);

    entry[label] = {
      selectionLabel: selectionLabel?.trim() ?? null,
      counter: counter?.trim() ?? null,
      stanzas: await countStanzas(page),
    };
    await page.screenshot({
      path: `${shots}/psalm1-${label}-${name}.png`,
      fullPage: false,
    });
  }

  report.widths[name] = entry;
  await context.close();
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
