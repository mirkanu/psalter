// Check the two swipe behaviours the verse selector has to keep apart.
//
//   node scripts/probe-selector-swipes.mjs <url>
//
// A swipe that starts inside the box list belongs to the list: it must not
// take the modal away. A swipe that starts outside it — on the header, say —
// must still dismiss the modal.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";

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

const dialogOpen = () =>
  page.evaluate(() => !!document.querySelector('[data-slot="dialog-content"]'));

const report = { url };

await page.goto(`${url}/psalms`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(1500);
await page.evaluate(() => {
  document.querySelector('[aria-label="Psalm 1"]')?.click();
});
await page.waitForTimeout(1500);
report.opened = await dialogOpen();

// 1. A swipe that starts inside the grid. The finger moves from the first
//    box's centre to the fourth's, so the boxes between are skipped over.
const boxCentre = async (index) => {
  const b = await page.locator(`[data-verse-index="${index}"]`).boundingBox();
  if (!b) throw new Error(`no box ${index}`);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};
const one = await boxCentre(1);
const four = await boxCentre(4);
await touch("touchStart", [{ x: one.x, y: one.y }]);
await page.waitForTimeout(450); // the long press arms the range gesture
for (let i = 1; i <= 6; i++) {
  await touch("touchMove", [
    { x: one.x + ((four.x - one.x) * i) / 6, y: one.y + ((four.y - one.y) * i) / 6 },
  ]);
}
await touch("touchEnd", []);
await page.waitForTimeout(700);
report.stillOpenAfterSwipeInsideGrid = await dialogOpen();
report.selectedAfterSwipeInsideGrid = await page.evaluate(() =>
  Array.from(document.querySelectorAll("[data-verse-index]"))
    .filter((el) => el.getAttribute("aria-pressed") === "true")
    .map((el) => el.getAttribute("data-verse-index")),
);

// 2. A swipe that starts outside the grid — on the title. It has to be
//    quick: a dismissal slower than 700ms is a scroll, not a dismissal.
const title = await page.locator('[data-slot="dialog-title"]').boundingBox();
const tx = title.x + title.width / 2;
const ty = title.y + title.height / 2;
await touch("touchStart", [{ x: tx, y: ty }]);
for (let i = 1; i <= 5; i++) {
  await touch("touchMove", [{ x: tx, y: ty + i * 40 }]);
}
await touch("touchEnd", []);
await page.waitForTimeout(1500);
report.stillOpenAfterSwipeOutsideGrid = await dialogOpen();

await browser.close();
console.log(JSON.stringify(report, null, 2));
