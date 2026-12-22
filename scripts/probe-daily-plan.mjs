// Establish that the daily plan opens the psalm on that day's verses.
//
//   secret run -- node scripts/probe-daily-plan.mjs <url>
//
// The plan's links carry the day's verses — `/psalms/50?verses=1-8` — and the
// psalm page resolves that range against its own text. The probe checks the
// whole chain: the calendar's link, the day's own page's link, the badge's
// link, and what the psalm page then shows.
//
// **A fresh browser session per page.** The `cprc.co.uk` zone runs
// `security_level = medium` with `browser_check` on, and the check is
// per-session: the first request in a session passes and a session that keeps
// requesting is met with the interstitial. So each step here gets its own
// context — one session per page, and one request per session.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from "./cloudflare-access-headers.mjs";

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";
const shots = process.argv[3] ?? "/tmp/stanza-shots";

const browser = await chromium.launch({
  args: ["--disable-blink-features=AutomationControlled"],
});

/** A fresh session, with the tour seen and the staff view on. */
async function freshSession() {
  const context = await browser.newContext({
    extraHTTPHeaders: cloudflareAccessHeaders(),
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
  return { context, page };
}

const report = { url };

/** Opens a path in its own session and reads the page. */
async function read(path, read) {
  const { context, page } = await freshSession();
  try {
    await page.goto(`${url}${path}`, { waitUntil: "domcontentloaded", timeout: 60000 });
    await page.waitForTimeout(3500);
    return await page.evaluate(read);
  } finally {
    await context.close();
  }
}

// 1. The calendar's cell for a day.
report.calendarCell = await read("/daily", () => {
  const cell = document.querySelector('a[aria-label*="Psalm "]');
  return {
    label: cell?.getAttribute("aria-label") ?? null,
    href: cell?.getAttribute("href") ?? null,
  };
});

// 2. The day's own page.
report.dayPageLink = await read("/daily/1", () => {
  const link = Array.from(document.querySelectorAll("a")).find((a) =>
    (a.getAttribute("href") ?? "").startsWith("/psalms/"),
  );
  return link?.getAttribute("href") ?? null;
});

// 3. The homepage's badge.
report.badgeLink = await read("/", () => {
  const link = Array.from(document.querySelectorAll("a")).find((a) =>
    (a.getAttribute("href") ?? "").startsWith("/psalms/"),
  );
  return link?.getAttribute("href") ?? null;
});

// 4. What the psalm page shows with the range in the address.
if (report.calendarCell?.href) {
  const { context, page } = await freshSession();
  await page.goto(`${url}${report.calendarCell.href}`, {
    waitUntil: "domcontentloaded",
    timeout: 60000,
  });
  await page.waitForTimeout(4000);
  report.psalmPage = await page.evaluate(() => ({
    url: location.href,
    challenged: document.title.includes("Just a moment"),
    selectionLabel:
      document
        .querySelector("[data-tour-target='stanza-selection']")
        ?.textContent?.trim() ?? null,
    counter:
      document.querySelector("[data-stanzas-indicator]")?.textContent?.trim() ?? null,
  }));
  await page.screenshot({ path: `${shots}/daily-plan-psalm.png` });
  await context.close();
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
