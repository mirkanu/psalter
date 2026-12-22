// Establish that the daily plan opens the psalm on that day's verses.
//
//   node scripts/probe-daily-plan.mjs <url>
//
// The plan's links carry the day's verses — `/psalms/50?verses=1-8` — and the
// psalm page resolves that range against its own text. The probe checks the
// whole chain: the calendar's link, the day's own page's link, the badge's
// link, and what the psalm page then shows.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";
const shots = process.argv[3] ?? "/tmp/stanza-shots";

const browser = await chromium.launch({
  args: ["--disable-blink-features=AutomationControlled"],
});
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
  for (const k of [
    "initialDone",
    "audioStepDone",
    "swipeStepDone",
    "tuneFitStepDone",
    "stanzaStepDone",
  ]) {
    window.localStorage.setItem("psalter.tour." + k, "true");
  }
});

const report = { url };

// 1. The calendar's cell for a day.
await page.goto(`${url}/daily`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
report.calendarCell = await page.evaluate(() => {
  const cell = document.querySelector('a[aria-label*="Psalm "]');
  return {
    label: cell?.getAttribute("aria-label") ?? null,
    href: cell?.getAttribute("href") ?? null,
  };
});
await page.screenshot({ path: `${shots}/daily-plan.png` });

// 2. The day's own page.
const dayMatch = report.calendarCell?.href?.match(/\/psalms\/(\d+)/);
if (dayMatch) {
  await page.goto(`${url}/daily/1`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(2000);
  report.dayPageLink = await page.evaluate(() => {
    const link = Array.from(document.querySelectorAll("a")).find((a) =>
      (a.getAttribute("href") ?? "").startsWith("/psalms/"),
    );
    return link?.getAttribute("href") ?? null;
  });
}

// 3. The homepage's badge.
await page.goto(`${url}/`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
report.badgeLink = await page.evaluate(() => {
  const link = Array.from(document.querySelectorAll("a")).find((a) =>
    (a.getAttribute("href") ?? "").startsWith("/psalms/"),
  );
  return link?.getAttribute("href") ?? null;
});

// 4. What the psalm page shows with the range in the address.
if (dayMatch) {
  const href = report.calendarCell.href;
  await page.goto(`${url}${href}`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(4000);
  report.psalmPage = await page.evaluate(() => ({
    url: location.href,
    selectionLabel:
      document
        .querySelector("[data-tour-target='stanza-selection']")
        ?.textContent?.trim() ?? null,
    lyricsBlocks: document.querySelectorAll(".lyrics-block").length,
    stanzas: document.querySelectorAll("[data-lyrics-stanza]").length,
  }));
  await page.screenshot({ path: `${shots}/daily-plan-psalm.png` });
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
