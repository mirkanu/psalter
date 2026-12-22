// Establish what the Stanza Selector looks like for a psalm with many
// stanzas, on a small phone.
//
//   node scripts/probe-selector-layout.mjs <url>
//
// Reports the modal's box, the verse grid's box, the footer's box, and
// whether the grid overflows its container — the case where the buttons
// stop being aligned with the bottom of the modal.

import { chromium } from "/home/gsd/infra/node_modules/playwright/index.mjs";
import { cloudflareAccessHeaders } from './cloudflare-access-headers.mjs'

const url = process.argv[2] ?? "https://psalter-beta.gsdlabs.dev";
const shots = process.argv[3] ?? "/tmp/stanza-shots";

const browser = await chromium.launch({ args: ["--disable-blink-features=AutomationControlled"] });
const report = { url, widths: {} };

for (const { name, width, height } of [
  { name: "390", width: 390, height: 844 },
  { name: "360", width: 360, height: 640 },
]) {
  const context = await browser.newContext({ extraHTTPHeaders: cloudflareAccessHeaders(),
    viewport: { width, height },
    hasTouch: true,
    isMobile: true,
    userAgent:
      "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36",
  });
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.localStorage.setItem("psalter.tour.initialDone", "true");
    window.localStorage.setItem("psalter.tour.audioStepDone", "true");
    window.localStorage.setItem("psalter.tour.swipeStepDone", "true");
    window.localStorage.setItem("psalter.tour.tuneFitStepDone", "true");
    window.localStorage.setItem("psalter.tour.stanzaStepDone", "true");
  });

  await page.goto(`${url}/psalms`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(1200);

  // Psalm 18 — many stanzas.
  await page.evaluate(() => {
    const box = document.querySelector('[aria-label="Psalm 18"]');
    box?.click();
  });
  await page.waitForTimeout(2000);

  const entry = await page.evaluate(() => {
    const dialog = document.querySelector('[data-slot="dialog-content"]');
    const grid = document.querySelector("[data-verse-boxes]");
    const footer = document.querySelector("[data-selector-footer]");
    // The scrolling body: the modal's own content area, which is what
    // scrolls when a psalm has more verses than fit.
    const body =
      document.querySelector("[data-selector-body]") ||
      dialog?.querySelector(":scope > div.overflow-y-auto") ||
      Array.from(dialog?.querySelectorAll("*") ?? []).find(
        (el) => el.scrollHeight > el.clientHeight + 1,
      ) ||
      null;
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
      dialog: rect(dialog),
      grid: rect(grid),
      body: rect(body),
      footer: rect(footer),
      boxes: document.querySelectorAll("[data-verse-index]").length,
      bodyScrollHeight: body?.scrollHeight ?? null,
      bodyClientHeight: body?.clientHeight ?? null,
      bodyScrolls: (body?.scrollHeight ?? 0) > (body?.clientHeight ?? 0) + 1,
      dialogScrollHeight: dialog?.scrollHeight ?? null,
      dialogClientHeight: dialog?.clientHeight ?? null,
      footerVisible: (() => {
        if (!footer || !dialog) return null;
        const f = footer.getBoundingClientRect();
        const d = dialog.getBoundingClientRect();
        return f.bottom <= d.bottom + 1;
      })(),
    };
  });

  await page.screenshot({ path: `${shots}/selector-ps18-${name}.png` });
  report.widths[name] = entry;
  await context.close();
}

await browser.close();
console.log(JSON.stringify(report, null, 2));
