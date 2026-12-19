"use client";

/**
 * Breadcrumb trail (issue #169).
 *
 * The house style was settled by four hand-written trails on the explore
 * sub-pages; this component generalises that pattern rather than inventing a
 * new one — `text-sm`, `gap-1`, `›` as the separator, the current page as a
 * non-link in `text-foreground`, and the same interactive-link classes.
 *
 * Three things it deliberately does:
 *
 *  - It is never an `<h1>`. Four UAT scripts read `document.querySelector('h1')`
 *    on a tune page and assert it is the tune name.
 *  - It costs no request. The crumbs are ordinary links through
 *    `src/components/Link.tsx`, whose prefetch is off by default.
 *  - It fits a 390 px phone. The middle crumb truncates; if even that does not
 *    fit, the middle collapses to `…`, which is a real link to the section.
 *
 * The measurement happens after mount (a `useLayoutEffect`), never during
 * render, so the server render is identical for everyone and there is no
 * layout shift: the measuring probes are absolutely positioned and take no
 * space in the flow.
 */
import { useLayoutEffect, useRef, useState } from "react";
import Link from "@/components/Link";

export interface BreadcrumbItem {
  /** The visible name of the crumb. */
  label: string;
  /** Where the crumb links to. The last crumb has none — it is the current page. */
  href?: string;
}

interface BreadcrumbsProps {
  /** The trail, from the top of the site down to the current page. */
  items: BreadcrumbItem[];
  /** Extra classes for the `<nav>` element. */
  className?: string;
}

/** The interactive classes the existing hand-written trails use. */
const LINK_CLASS =
  "hover:text-foreground active:bg-muted active:translate-y-px transition-all duration-75";

/** The separator the existing hand-written trails use. */
const SEPARATOR = "›";

/** Middle crumbs are capped at this width when the trail has to be squeezed. */
const MIDDLE_MAX_WIDTH = "max-w-40";

/** The current page's name is capped at this width when squeezed. */
const CURRENT_MAX_WIDTH = "max-w-[60%]";

type LayoutMode = "full" | "truncated" | "collapsed";

/**
 * The `BreadcrumbList` structured data for a trail.
 *
 * Exported so the shape can be asserted directly, and so the JSON-LD always
 * describes the *whole* trail — the collapsed rendering is a display
 * decision, not a different path.
 */
export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => {
      const entry: Record<string, unknown> = {
        "@type": "ListItem",
        position: index + 1,
        name: item.label,
      };
      // The last crumb is the current page. It has no href of its own, so it
      // names the page rather than pointing at it.
      if (item.href && index < items.length - 1) {
        entry.item = item.href;
      }
      return entry;
    }),
  };
}

function CrumbLink({
  item,
  className,
}: {
  item: BreadcrumbItem;
  className?: string;
}) {
  return (
    <Link
      href={item.href ?? "#"}
      className={`${LINK_CLASS} truncate min-w-0 ${className ?? ""}`}
    >
      {item.label}
    </Link>
  );
}

/**
 * The same trail, drawn as plain text.
 *
 * Used by the measuring probes: a probe must not put real links in the
 * document, or the page would carry each crumb twice.
 */
function CrumbText({ item, className }: { item: BreadcrumbItem; className?: string }) {
  return <span className={`truncate min-w-0 ${className ?? ""}`}>{item.label}</span>;
}

function CrumbCurrent({
  item,
  className,
}: {
  item: BreadcrumbItem;
  className?: string;
}) {
  return (
    <span
      aria-current="page"
      className={`text-foreground truncate min-w-0 ${className ?? ""}`}
    >
      {item.label}
    </span>
  );
}

function Separator() {
  return <span className="shrink-0">{SEPARATOR}</span>;
}

/**
 * The trail, rendered as a list of crumbs with `›` between them.
 *
 * `mode` decides how a squeezed trail is presented:
 *  - `full` — everything as given.
 *  - `truncated` — the middle crumbs (and the current page) are capped and
 *    ellipsised.
 *  - `collapsed` — the middle is replaced by a single `…` link to the section.
 */
function Trail({
  items,
  mode,
  probe = false,
}: {
  items: BreadcrumbItem[];
  mode: LayoutMode;
  probe?: boolean;
}) {
  const middleClass =
    mode === "truncated" ? MIDDLE_MAX_WIDTH : undefined;
  const currentClass = mode === "truncated" ? CURRENT_MAX_WIDTH : undefined;

  const rendered = items.map((item, index) => {
    const isLast = index === items.length - 1;
    const isMiddle = !isLast && index > 0;
    const content = probe ? (
      <CrumbText item={item} className={isMiddle ? middleClass : currentClass} />
    ) : isLast ? (
      <CrumbCurrent item={item} className={currentClass} />
    ) : (
      <CrumbLink item={item} className={isMiddle ? middleClass : undefined} />
    );
    return (
      <li
        key={`${item.label}-${index}`}
        className={`flex items-center gap-1 min-w-0 ${isLast ? "shrink" : ""}`}
      >
        {content}
        {!isLast && <Separator />}
      </li>
    );
  });

  return (
    <ol
      className={`flex items-center gap-1 min-w-0 ${
        probe ? "w-max whitespace-nowrap" : "flex-nowrap"
      }`}
    >
      {rendered}
    </ol>
  );
}

export default function Breadcrumbs({ items, className }: BreadcrumbsProps) {
  const navRef = useRef<HTMLElement | null>(null);
  const fullProbeRef = useRef<HTMLDivElement | null>(null);
  const truncatedProbeRef = useRef<HTMLDivElement | null>(null);
  const collapsedProbeRef = useRef<HTMLDivElement | null>(null);
  const [mode, setMode] = useState<LayoutMode>("full");

  const last = items[items.length - 1];
  const first = items[0];
  // The section the `…` links to: the crumb above the current page.
  const section = items.length > 1 ? items[items.length - 2] : undefined;

  useLayoutEffect(() => {
    const nav = navRef.current;
    const fullProbe = fullProbeRef.current;
    const truncatedProbe = truncatedProbeRef.current;
    const collapsedProbe = collapsedProbeRef.current;
    if (!nav || !fullProbe || !truncatedProbe || !collapsedProbe) return;

    const measure = () => {
      const available = nav.clientWidth;
      // Not measurable — before layout, or in a test environment. Leave the
      // trail as it was given.
      if (!available) return;
      const natural = fullProbe.scrollWidth;
      const squeezed = truncatedProbe.scrollWidth;
      const collapsed = collapsedProbe.scrollWidth;
      const next: LayoutMode =
        natural <= available
          ? "full"
          : squeezed <= available
            ? "truncated"
            : collapsed <= available
              ? "collapsed"
              : "truncated";
      setMode((previous) => (previous === next ? previous : next));
    };

    measure();
    window.addEventListener("resize", measure);
    let observer: ResizeObserver | undefined;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(nav);
    }
    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, [items]);

  const jsonLd = buildBreadcrumbJsonLd(items);

  return (
    <>
      <nav
        ref={navRef}
        aria-label="Breadcrumb"
        data-bc-nav="true"
        className={`flex items-center text-sm text-muted-foreground overflow-hidden ${
          className ?? ""
        }`}
      >
        {mode === "collapsed" && first ? (
          <ol className="flex items-center gap-1 min-w-0 flex-nowrap">
            <li className="flex items-center gap-1 min-w-0">
              <CrumbLink item={first} />
            </li>
            <li className="flex items-center gap-1 min-w-0">
              <Separator />
            </li>
            <li className="flex items-center gap-1 min-w-0">
              <Link
                href={section?.href ?? first.href ?? "#"}
                aria-label={section ? `Go to ${section.label}` : "More"}
                className={`${LINK_CLASS} truncate min-w-0`}
              >
                …
              </Link>
            </li>
            <li className="flex items-center gap-1 min-w-0">
              <Separator />
            </li>
            <li className="flex items-center gap-1 min-w-0">
              {last ? <CrumbCurrent item={last} /> : null}
            </li>
          </ol>
        ) : (
          <Trail items={items} mode={mode} />
        )}

        {/* Measuring probes: absolutely positioned, so they take no space in
            the flow and the page does not shift when they are measured. */}
        <div
          ref={fullProbeRef}
          aria-hidden="true"
          data-bc-probe="full"
          className="pointer-events-none absolute invisible w-max whitespace-nowrap"
        >
          <Trail items={items} mode="full" probe />
        </div>
        <div
          ref={truncatedProbeRef}
          aria-hidden="true"
          data-bc-probe="truncated"
          className="pointer-events-none absolute invisible w-max whitespace-nowrap"
        >
          <Trail items={items} mode="truncated" probe />
        </div>
        <div
          ref={collapsedProbeRef}
          aria-hidden="true"
          data-bc-probe="collapsed"
          className="pointer-events-none absolute invisible w-max whitespace-nowrap"
        >
          <ol className="flex items-center gap-1 min-w-0">
            <li className="flex items-center gap-1 min-w-0">
              {first ? <CrumbText item={first} /> : null}
            </li>
            <li className="flex items-center gap-1 min-w-0">
              <Separator />
            </li>
            <li className="flex items-center gap-1 min-w-0">
              <span className="truncate min-w-0">…</span>
            </li>
            <li className="flex items-center gap-1 min-w-0">
              <Separator />
            </li>
            <li className="flex items-center gap-1 min-w-0">
              {last ? <CrumbText item={last} /> : null}
            </li>
          </ol>
        </div>
      </nav>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
    </>
  );
}
