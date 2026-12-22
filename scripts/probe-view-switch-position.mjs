// Establish what happens to the sing view's position when the view changes.
//
//   node scripts/probe-view-switch-position.mjs <url>
//
// Reports the stanza position before the switch, in the view that was
// switched to, and after switching back — the evidence behind the
// onboarding tour's answer about what a view change does to the position.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev/psalms/1";

const browser = await chromium.launch();
const context = await browser.newContext({ extraHTTPHeaders: cloudflareAccessHeaders(),
  viewport: { width: 390, height: 844 },
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
});
const page = await context.newPage();

// Start in the inline-staff view, the only one that paginates, with the
// onboarding tour already seen — the tour's overlay covers the page and
// would intercept every click.
await page.addInitScript(() => {
  window.localStorage.setItem("psalter-score-mode", "staff");
  window.localStorage.setItem("psalter.tour.initialDone", "true");
  window.localStorage.setItem("psalter.tour.audioStepDone", "true");
  window.localStorage.setItem("psalter.tour.swipeStepDone", "true");
});

await page.goto(url, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);

const readPosition = async () => {
  const el = await page.$("[data-stanzas-indicator]");
  if (!el) return null;
  const text = (await el.textContent())?.trim() ?? "";
  return text.length ? text : null;
};

const clickGearOption = async (selector) => {
  await page.click("[data-singing-gear]");
  await page.waitForTimeout(700);
  const option = page.locator(selector).first();
  await option.scrollIntoViewIfNeeded();
  await option.click();
  await page.waitForTimeout(1200);
};

const report = { url };

report.positionOnArrival = await readPosition();

// Move on a stanza, so there is a position to lose.
const next = await page.$("[data-stanza-next]");
report.hasNextButton = !!next;
if (next) {
  await next.click();
  await page.waitForTimeout(1200);
}
report.positionAfterMovingOn = await readPosition();

// Switch to Lyrics Only.
await clickGearOption('[data-settings-main="lyrics-only"]');
report.positionInLyricsOnly = await readPosition();
report.lyricsOnlyShowsPosition = !!(await readPosition());

// Switch back to Music Notes.
await clickGearOption("#settings-tab-music-notes");
report.positionBackInMusicNotes = await readPosition();
report.positionPreserved =
  report.positionAfterMovingOn !== null &&
  report.positionBackInMusicNotes === report.positionAfterMovingOn;

console.log(JSON.stringify(report, null, 2));
await browser.close();
