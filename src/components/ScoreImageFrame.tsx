'use client'

/**
 * ScoreImageFrame — the space reserved for a tune score image while it loads
 * (issue #155).
 *
 * The score sheet is the heaviest thing the site loads — 480–710 KB of JPEG
 * on a phone — and the page used to reserve *no* space for it, so the
 * content jumped when the image arrived. This component holds that space:
 *
 *  - an `aspect-[4/3]` box reserves the image's place before the request
 *    finishes. 312 of the 320 local scans are exactly 2000×1500, so 4:3 is
 *    right for about 97.5% of them; the rest are letterboxed by
 *    `object-contain` rather than cropped.
 *  - a wireframe stands in for the image until it arrives — a bordered box
 *    shaped like a scanned page: a wide band at the top, ruled lines, and a
 *    caption. It is drawn on the house's surface tokens, not as a pulsing
 *    grey block.
 *  - the image itself is untouched: the same URL, the same raw `<img>` (the
 *    R2 host is not in `next.config.ts`'s `remotePatterns`, so `next/image`
 *    is not available), the same `alt` text.
 *
 * A surface with no image to show must not use this component at all — there
 * is no request, `onLoad` would never fire, and the wireframe would stand
 * there for ever.
 */
import { useState } from "react";
import { cn } from "@/lib/utils";

interface ScoreImageFrameProps {
  /** The image URL. */
  src: string;
  /** The image's alternative text — unchanged from before. */
  alt: string;
  /** Classes for the reserved box. */
  className?: string;
  /** Classes for the image inside the box. */
  imageClassName?: string;
}

/**
 * The wireframe: a bordered box shaped like a scanned page.
 *
 * `aria-hidden` — it is a picture of a picture, and the image's own `alt`
 * text is what a screen reader should hear.
 */
function ScoreWireframe() {
  return (
    <div
      aria-hidden="true"
      data-score-wireframe="true"
      className="absolute inset-0 flex flex-col gap-3 rounded-md border border-border bg-muted/40 p-3"
    >
      {/* A wide band at the top — the head of a scanned page. */}
      <div className="h-4 w-2/5 rounded-full bg-muted-foreground/25" />
      {/* Ruled lines — the staves of the page. */}
      <div className="flex flex-1 flex-col justify-center gap-2">
        {[0, 1, 2, 3, 4].map((line) => (
          <div
            key={line}
            className="h-px w-full bg-border"
            style={{ width: `${100 - line * 12}%` }}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">Loading the scanned score…</p>
    </div>
  );
}

export function ScoreImageFrame({
  src,
  alt,
  className,
  imageClassName,
}: ScoreImageFrameProps) {
  const [settled, setSettled] = useState(false);

  return (
    <div
      className={cn(
        "relative w-full aspect-[4/3] overflow-hidden rounded-md border border-border",
        className,
      )}
    >
      {!settled && <ScoreWireframe />}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt={alt}
        onLoad={() => setSettled(true)}
        onError={() => setSettled(true)}
        className={cn("absolute inset-0 h-full w-full object-contain", imageClassName)}
      />
    </div>
  );
}
