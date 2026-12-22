// Establish what the precenting bar's height does to the sing view's layout.
//
//   node scripts/probe-precenting-layout.mjs <url>
//
// The precenting mode adds a green bar above the sing view's chrome. The sing
// view's region is a fixed height that subtracts the site header and the top
// bar — but not the precenting bar — so the region is that much taller than
// the space it has, and its bottom runs under the fixed bottom bar.
//
// This probe measures the geometry directly: where the region ends, where the
// bottom bar begins, and how the two move when a bar the height of the
// precenting bar is inserted above the sing view's chrome.
//
// It measures twice: with the chrome showing, and with the chrome hidden —
// the sing view grows into the space the header and the top bar left, and the
// precenting bar is still on screen, so the region has to start below it.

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
      return {
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        height: Math.round(r.height),
      };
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

await page.goto(`${url}/psalms/1`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(2500);
report.withoutPrecentingBar = await measure();
await page.screenshot({ path: "/tmp/stanza-shots/precenting-before.png" });

// Now simulate the precenting bar: the same 36px strip, in the same place —
// above the sing view's chrome — and the same `--psalter-precent-inset` the
// precenting page carries.
await page.evaluate(() => {
  const header = document.querySelector("[data-scroll-hidden]");
  const main = document.querySelector("main[data-notation-region]");
  const bar = document.createElement("div");
  bar.id = "probe-precenting-bar";
  bar.style.height = "36px";
  bar.style.background = "rgb(220 252 231)";
  (header ?? main)?.parentElement?.insertBefore(bar, header ?? main);
  // The property is set on the wrapper the precenting page renders, which
  // carries both the bar and the sing view — so the region inherits it.
  main?.parentElement?.style.setProperty("--psalter-precent-inset", "36px");
});
await page.waitForTimeout(800);
report.withPrecentingBar = await measure();
await page.screenshot({ path: "/tmp/stanza-shots/precenting-after.png" });

// With the chrome hidden: the region grows into the space the header and the
// top bar left, and the precenting bar is still on screen.
//
// The chrome-hide path is disabled on mobile — "mobile scroll-hide-UI
// disabled per user request" (SingingView.tsx, 2026-09-02) — so scrolling
// does not reach it. The probe reports whether it did, and the rule it would
// follow is unit-tested in src/lib/sing-view-region.test.ts.
await page.evaluate(() => {
  const scroller = document.querySelector(
    "main[data-notation-region] .overflow-y-auto",
  );
  if (scroller) scroller.scrollTop = scroller.scrollHeight;
});
await page.waitForTimeout(1200);
report.withPrecentingBarAndChromeHidden = await measure();
report.chromeHidesOnScroll = await page.evaluate(() => {
  const main = document.querySelector("main[data-notation-region]");
  const style = main?.getAttribute("style") ?? "";
  return style.includes("margin-top") || style.includes("marginTop");
});
await page.screenshot({ path: "/tmp/stanza-shots/precenting-chrome-hidden.png" });

await browser.close();
console.log(JSON.stringify(report, null, 2));
