// Establish what the Stanza Selector's drag gesture does on a touch device.
//
//   node scripts/probe-stanza-drag.mjs <url>
//
// Drives the real touch events through CDP — a long press followed by a drag
// across the stanza boxes, and a plain vertical drag — and reports which
// stanzas each gesture selected.
//
// The long press is 400 ms, so the drag probe has to hold the touch still for
// that long before it moves.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";
const shots = process.argv[3] ?? "/tmp/stanza-shots";

const LONG_PRESS_MS = 400;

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

const cdp = await context.newCDPSession(page);

async function touch(type, points) {
  await cdp.send("Input.dispatchTouchEvent", {
    type,
    touchPoints: points.map((p, i) => ({ x: p.x, y: p.y, id: i })),
  });
}

const boxCentre = async (index) => {
  const box = page.locator(`[data-verse-index="${index}"]`);
  const b = await box.boundingBox();
  if (!b) throw new Error(`no box for stanza ${index}`);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

const selected = () =>
  page.evaluate(() =>
    Array.from(document.querySelectorAll("[data-verse-index]"))
      .filter((el) => el.getAttribute("aria-pressed") === "true")
      .map((el) => el.getAttribute("data-verse-index")),
  );

const report = { url };

await page.goto(`${url}/psalms`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await page.locator("[data-psalm-box]").first().click();
await page.waitForTimeout(1500);

const labels = await page.evaluate(() =>
  Array.from(document.querySelectorAll("[data-verse-index]")).map((el) => ({
    index: el.getAttribute("data-verse-index"),
    label: el.textContent,
  })),
);
report.labels = labels;

// 1. A long press followed by a drag selects the run under the finger.
{
  const from = await boxCentre(1);
  const to = await boxCentre(3);
  await touch("touchStart", [from]);
  await page.waitForTimeout(LONG_PRESS_MS + 120);
  for (let step = 1; step <= 6; step++) {
    await touch("touchMove", [
      { x: from.x + ((to.x - from.x) * step) / 6, y: from.y + ((to.y - from.y) * step) / 6 },
    ]);
    await page.waitForTimeout(40);
  }
  await touch("touchEnd", []);
  await page.waitForTimeout(400);
  report.afterLongPressDrag = await selected();
  await page.screenshot({ path: `${shots}/drag-long-press.png` });
}

// 2. A plain vertical drag selects nothing.
await page.reload({ waitUntil: "domcontentloaded" });
await page.waitForTimeout(1200);
await page.locator("[data-psalm-box]").first().click();
await page.waitForTimeout(1500);
{
  const from = await boxCentre(1);
  await touch("touchStart", [from]);
  for (let step = 1; step <= 6; step++) {
    await touch("touchMove", [{ x: from.x, y: from.y + step * 30 }]);
    await page.waitForTimeout(30);
  }
  await touch("touchEnd", []);
  await page.waitForTimeout(400);
  report.afterPlainVerticalDrag = await selected();
  await page.screenshot({ path: `${shots}/drag-vertical.png` });
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
