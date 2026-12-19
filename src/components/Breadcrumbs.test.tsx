// @vitest-environment jsdom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, cleanup, act } from "@testing-library/react";
import Breadcrumbs, { buildBreadcrumbJsonLd } from "./Breadcrumbs";

afterEach(() => {
  cleanup();
});

const TRAIL = [
  { label: "Home", href: "/" },
  { label: "Tunes", href: "/tunes" },
  { label: "Beatitudo" },
];

function crumbsIn(container: HTMLElement): HTMLElement[] {
  return Array.from(
    container.querySelectorAll('[data-bc-nav="true"] > ol > li'),
  );
}

function linksIn(container: HTMLElement): HTMLAnchorElement[] {
  return Array.from(container.querySelectorAll("a"));
}

/** The text of the visible trail — the measuring probes are not part of it. */
function visibleTrailText(container: HTMLElement): string {
  return (
    container.querySelector('[data-bc-nav="true"] > ol')?.textContent ?? ""
  );
}

/**
 * Pretend the viewport is `available` pixels wide and that the three probes
 * measure the given widths, then let the component re-measure.
 */
function setWidths(
  container: HTMLElement,
  available: number,
  widths: { full: number; truncated: number; collapsed: number },
) {
  const nav = container.querySelector('[data-bc-nav="true"]') as HTMLElement;
  Object.defineProperty(nav, "clientWidth", {
    configurable: true,
    value: available,
  });
  container.querySelectorAll<HTMLElement>("[data-bc-probe]").forEach((probe) => {
    const kind = probe.getAttribute("data-bc-probe") as keyof typeof widths;
    Object.defineProperty(probe, "scrollWidth", {
      configurable: true,
      value: widths[kind],
    });
  });
  act(() => {
    window.dispatchEvent(new Event("resize"));
  });
}

describe("Breadcrumbs", () => {
  it("renders a nav with an ordered list of crumbs", () => {
    const { container } = render(<Breadcrumbs items={TRAIL} />);
    const nav = container.querySelector('nav[aria-label="Breadcrumb"]');
    expect(nav).not.toBeNull();
    expect(nav?.querySelector("ol")).not.toBeNull();
  });

  it("links every crumb except the last", () => {
    const { container } = render(<Breadcrumbs items={TRAIL} />);
    const anchors = linksIn(container);
    // Two links: Home and Tunes. The current page is not one of them.
    expect(anchors.map((a) => a.getAttribute("href"))).toEqual(["/", "/tunes"]);
    expect(anchors.some((a) => a.textContent === "Beatitudo")).toBe(false);
  });

  it("marks the last crumb as the current page, and not as a link", () => {
    const { container } = render(<Breadcrumbs items={TRAIL} />);
    const current = container.querySelector('[aria-current="page"]');
    expect(current).not.toBeNull();
    expect(current?.textContent).toBe("Beatitudo");
    expect(current?.tagName).toBe("SPAN");
  });

  it("uses the house style: › separators and the interactive link classes", () => {
    const { container } = render(<Breadcrumbs items={TRAIL} />);
    expect(container.textContent).toContain("›");
    const home = container.querySelector('a[href="/"]');
    expect(home?.className).toContain("hover:text-foreground");
    expect(home?.className).toContain("active:translate-y-px");
    expect(home?.className).toContain("transition-all");
    expect(home?.className).toContain("duration-75");
  });

  it("emits a BreadcrumbList matching the trail, in order", () => {
    const { container } = render(<Breadcrumbs items={TRAIL} />);
    const script = container.querySelector(
      'script[type="application/ld+json"]',
    );
    expect(script).not.toBeNull();
    const data = JSON.parse(script?.textContent ?? "{}");
    expect(data["@type"]).toBe("BreadcrumbList");
    expect(data.itemListElement.map((i: { name: string }) => i.name)).toEqual([
      "Home",
      "Tunes",
      "Beatitudo",
    ]);
    expect(data.itemListElement.map((i: { position: number }) => i.position)).toEqual([
      1, 2, 3,
    ]);
    // Every crumb but the current page points at a page.
    expect(data.itemListElement[0].item).toBe("/");
    expect(data.itemListElement[1].item).toBe("/tunes");
    expect(data.itemListElement[2].item).toBeUndefined();
  });

  it("describes the whole trail in the structured data even when collapsed", () => {
    const { container } = render(<Breadcrumbs items={TRAIL} />);
    setWidths(container, 120, { full: 900, truncated: 800, collapsed: 90 });
    expect(visibleTrailText(container)).toContain("…");
    const data = JSON.parse(
      container.querySelector('script[type="application/ld+json"]')?.textContent ??
        "{}",
    );
    expect(data.itemListElement).toHaveLength(3);
    expect(data.itemListElement[2].name).toBe("Beatitudo");
  });

  it("builds the same structured data from the exported helper", () => {
    const data = buildBreadcrumbJsonLd(TRAIL);
    expect(data["@context"]).toBe("https://schema.org");
    expect(data["@type"]).toBe("BreadcrumbList");
    expect(data.itemListElement).toHaveLength(3);
  });

  it("truncates the middle crumb when the trail is a little too long", () => {
    const { container } = render(<Breadcrumbs items={TRAIL} />);
    setWidths(container, 300, { full: 900, truncated: 280, collapsed: 90 });
    // No collapse — the trail stays whole, with the middle crumb capped.
    expect(container.querySelector('[data-bc-nav="true"] > ol a[href="/tunes"]')
      ?.className).toContain("max-w-40");
    expect(visibleTrailText(container)).not.toContain("…");
  });

  it("collapses the middle of a long trail to a link to the section", () => {
    const { container } = render(<Breadcrumbs items={TRAIL} />);
    setWidths(container, 120, { full: 900, truncated: 800, collapsed: 90 });

    const visibleOl = container.querySelector('[data-bc-nav="true"] > ol');
    const anchors = Array.from(visibleOl?.querySelectorAll("a") ?? []);
    const ellipsis = anchors.find((a) => a.textContent === "…");
    expect(ellipsis).toBeDefined();
    expect(ellipsis?.textContent).toBe("…");
    // The `…` is a real link to the section, not a dead end.
    expect(ellipsis?.getAttribute("href")).toBe("/tunes");
    // The current page is still named.
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe(
      "Beatitudo",
    );
  });

  it("does not collapse when the trail fits", () => {
    const { container } = render(<Breadcrumbs items={TRAIL} />);
    setWidths(container, 900, { full: 400, truncated: 300, collapsed: 90 });
    expect(visibleTrailText(container)).not.toContain("…");
    expect(container.querySelectorAll('[aria-current="page"]')).toHaveLength(1);
  });

  it("issues no request of its own — the crumbs are ordinary links", () => {
    const { container } = render(<Breadcrumbs items={TRAIL} />);
    // The measuring probes are hidden and carry no links, so the document
    // holds exactly one link per crumb.
    expect(linksIn(container)).toHaveLength(2);
    expect(
      container.querySelectorAll('[data-bc-probe] a'),
    ).toHaveLength(0);
  });

  it("renders the single crumb as the current page, not as a link", () => {
    const { container } = render(
      <Breadcrumbs items={[{ label: "Home", href: "/" }]} />,
    );
    expect(container.querySelectorAll("a")).toHaveLength(0);
    expect(container.querySelector('[aria-current="page"]')?.textContent).toBe(
      "Home",
    );
  });
});
