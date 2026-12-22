// Establish what the precenting bar's height does to the sing view's layout.
//
//   node scripts/probe-precenting-layout.mjs <url>
//
// The precenting mode adds a green bar above the sing view's top bar. The
// sing view's region is a fixed height that subtracts the site header and
// the top bar — but not the precenting bar — so the region is that much
// taller than the space it has, and its bottom runs under the fixed bottom
// bar.
//
// This probe measures the geometry directly: where the lyrics end, where the
// bottom bar begins, and how the two move when a bar the height of the
// precenting bar is inserted above the sing view.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";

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

/** The geometry the probe cares about. */
const measure = () =>
  page.evaluate(() => {
    const main = document.querySelector("main[data-notation-region]");
    const bar = document.querySelector("[data-stanzas-indicator]");
    const barRoot = bar?.closest(".fixed");
    const lyrics = document.querySelector(".lyrics-block");
    const viewarea = document.querySelector("[data-notation-viewarea]");
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return { top: Math.round(r.top), bottom: Math.round(r.bottom), height: Math.round(r.height) }
    };
    return {
      viewport: window.innerHeight,
      main: rect(main),
      bottomBar: rect(barRoot),
      lyrics: rect(lyrics),
      viewarea: rect(viewarea),
      documentScrollHeight: document.documentElement.scrollHeight,
      documentScrollTop: document.documentElement.scrollTop,
    };
  });

const report = { url };

await page.goto(`${url}/psalms/1`, { waitUntil: "networkidle" });
await page.waitForTimeout(2500);
report.withoutPrecentingBar = await measure();
await page.screenshot({ path: "/tmp/stanza-shots/precenting-before.png" });

// Now simulate the precenting bar: the same 36px strip, and the same
// `--psalter-precent-inset` the precenting page carries.
await page.evaluate(() => {
  const main = document.querySelector("main[data-notation-region]");
  const bar = document.createElement("div");
  bar.id = "probe-precenting-bar";
  bar.style.height = "36px";
  bar.style.background = "rgb(220 252 231)";
  main?.parentElement?.insertBefore(bar, main);
  main?.parentElement?.style.setProperty("--psalter-precent-inset", "36px");
});
await page.waitForTimeout(800);
report.withPrecentingBar = await measure();
await page.screenshot({ path: "/tmp/stanza-shots/precenting-after.png" });

await browser.close();
console.log(JSON.stringify(report, null, 2));
