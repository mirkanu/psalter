// Establish whether the precenting bar breaks the sing view's scrolling.
//
//   node scripts/probe-precenting-scroll.mjs <url>
//
// The precenting route stacks a green bar above the sing view. The sing
// view's region is a fixed height that subtracts the chrome above it, so the
// bar's height has to be subtracted too — but the region's inner scroll
// region is gated: when its content fits, the gate hides the overflow, and
// when it does not, the content scrolls.
//
// This probe reproduces the precenting route's structure faithfully — the bar
// as a sibling of the sing view, and the custom property on their common
// parent, exactly as the route renders it — and reports the scroll region's
// geometry before and after.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";
const psalm = process.argv[3] ?? "1";
const mode = process.argv[4] ?? "lyrics";

const browser = await chromium.launch({ args: ["--disable-blink-features=AutomationControlled"] });
const context = await browser.newContext({ extraHTTPHeaders: cloudflareAccessHeaders(),
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
  userAgent:
    "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
});
const page = await context.newPage();
await page.addInitScript(
  ([m]) => {
    window.localStorage.setItem("psalter-score-mode", m);
    for (const k of [
      "initialDone",
      "audioStepDone",
      "swipeStepDone",
      "tuneFitStepDone",
      "stanzaStepDone",
    ]) {
      window.localStorage.setItem("psalter.tour." + k, "true");
    }
  },
  [mode],
);

const measure = () =>
  page.evaluate(() => {
    const main = document.querySelector("main[data-notation-region]");
    const viewarea = document.querySelector("[data-notation-viewarea]");
    const lyricsScroll = document.querySelector("[data-lyrics-scroll]");
    const notationSlot = document.querySelector("[data-notation-slot]");
    const rect = (el) => {
      if (!el) return null;
      const r = el.getBoundingClientRect();
      return {
        top: Math.round(r.top),
        bottom: Math.round(r.bottom),
        height: Math.round(r.height),
      };
    };
    const canScroll = (el) => {
      if (!el) return null;
      const before = el.scrollTop;
      el.scrollTop = 99999;
      const after = el.scrollTop;
      el.scrollTop = before;
      return after > 0;
    };
    const describe = (el) =>
      el
        ? {
            ...rect(el),
            overflowY: getComputedStyle(el).overflowY,
            scrollHeight: el.scrollHeight,
            clientHeight: el.clientHeight,
            canScroll: canScroll(el),
          }
        : null;
    return {
      viewport: window.innerHeight,
      main: rect(main),
      viewarea: describe(viewarea),
      lyricsScroll: describe(lyricsScroll),
      notationSlot: describe(notationSlot),
      documentScrollHeight: document.documentElement.scrollHeight,
    };
  });

const report = { url, psalm, mode };

await page.goto(`${url}/psalms/${psalm}`, { waitUntil: "domcontentloaded" });
await page.waitForTimeout(3000);
report.withoutPrecentingBar = await measure();

// The precenting route's structure: a `display: contents` wrapper carrying
// the bar and the sing view, with the bar's height as a custom property.
await page.evaluate(() => {
  const sing = document.querySelector("[data-singing-view]");
  const bar = document.createElement("div");
  bar.id = "probe-precenting-bar";
  bar.style.height = "36px";
  bar.style.background = "rgb(220 252 231)";
  const wrapper = document.createElement("div");
  wrapper.style.display = "contents";
  wrapper.style.setProperty("--psalter-precent-inset", "36px");
  sing?.parentElement?.insertBefore(wrapper, sing);
  wrapper.appendChild(bar);
  wrapper.appendChild(sing);
});
await page.waitForTimeout(1200);
report.withPrecentingBar = await measure();
await page.screenshot({ path: "/tmp/stanza-shots/precenting-scroll.png" });

await browser.close();
console.log(JSON.stringify(report, null, 2));
