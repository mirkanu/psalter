'use client'

import { useLayoutEffect, useState, type ReactNode, type RefObject } from 'react'

interface Props {
  /**
   * The scrollable element. It must be the child of this component.
   */
  scrollRef: RefObject<HTMLElement | null>
  children: ReactNode
  /** The hint's wording. */
  hint?: string
  /** Class for the wrapper around the child and the hint. */
  className?: string
}

/**
 * The trailing-edge fade. A mask rather than an overlay, so it belongs to
 * the strip itself and travels with it — an overlay would be positioned
 * against the page and would slide away the moment a sticky strip stayed
 * put.
 */
const TRAILING_FADE =
  'linear-gradient(to right, black calc(100% - 2.5rem), transparent)'

/**
 * HorizontalScrollCue — says "this is read sideways".
 *
 * On a phone a strip of tabs or chips is often wider than the screen. The
 * visitor then sees the content stop at the edge with nothing to say that
 * more is there, and reads the trailing items as missing rather than as
 * "scroll for more" (issue #167).
 *
 * This component adds two things, and only while there is something to
 * scroll to:
 *
 * - a fade over the trailing edge of the strip, so it visibly continues
 *   past the edge,
 * - a short "swipe for more" hint, in the page's own flow BELOW the strip,
 *   so it never covers an item.
 *
 * Both are driven by measurement — the strip's own `scrollWidth`,
 * `clientWidth` and `scrollLeft` — rather than by a guess about the
 * viewport, so the cue appears exactly when the content overflows and
 * disappears when the strip has been swiped to its end.
 */
export function HorizontalScrollCue({
  scrollRef,
  children,
  hint = 'Swipe for more',
  className,
}: Props) {
  const [hasMore, setHasMore] = useState(false)

  // useLayoutEffect, not useEffect: the hint is a line of text that changes
  // the height of the block it sits in, and on a sticky strip that height
  // change would be a visible jump. Measured before the first paint, it is
  // simply part of the first frame.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return

    const report = () => {
      const overflow = el.scrollWidth - el.clientWidth
      // More than a pixel of overflow, and not yet scrolled to the end.
      setHasMore(overflow > 1 && el.scrollLeft < overflow - 1)
    }

    report()
    el.addEventListener('scroll', report, { passive: true })
    // ResizeObserver is not everywhere (and not in jsdom), so it is used
    // when it is there and skipped when it is not — the scroll listener and
    // the window resize still keep the measurement fresh.
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(report) : null
    ro?.observe(el)
    // The strip's own box does not change when its CONTENT gets wider (a
    // webfont that widens the labels, an image that loads late), so the
    // content element is observed too — that is what changes.
    const content = el.firstElementChild
    if (content) ro?.observe(content)
    // A webfont or a late-loading image can change the strip's width after
    // the first measurement.
    window.addEventListener('resize', report)
    return () => {
      el.removeEventListener('scroll', report)
      ro?.disconnect()
      window.removeEventListener('resize', report)
    }
  }, [scrollRef])

  // The fade lives on the STRIP, not on the wrapper: the wrapper also holds
  // the hint, and the hint must not be faded.
  useLayoutEffect(() => {
    const el = scrollRef.current
    if (!el) return
    el.style.maskImage = hasMore ? TRAILING_FADE : ''
    el.style.webkitMaskImage = hasMore ? TRAILING_FADE : ''
    return () => {
      el.style.maskImage = ''
      el.style.webkitMaskImage = ''
    }
  }, [hasMore, scrollRef])

  return (
    <div className={className} data-scroll-cue={hasMore ? 'more' : undefined}>
      {children}
      {hasMore && (
        <p data-scroll-cue-hint className="mt-1 text-xs text-muted-foreground">
          {hint} &rarr;
        </p>
      )}
    </div>
  )
}
