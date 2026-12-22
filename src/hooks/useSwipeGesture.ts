'use client'

import { useEffect } from 'react'
import type { RefObject } from 'react'

/** Which axes a swipe may commit on. */
export type SwipeAxis = 'horizontal' | 'vertical' | 'both'

interface SwipeOptions {
  onSwipeLeft?: () => void
  onSwipeRight?: () => void
  /**
   * Called when a committed *downward* swipe is recognised. Vertical mode
   * only — issue #171's swipe-to-dismiss.
   */
  onSwipeDown?: () => void
  /**
   * Called while a vertical drag is in progress, with the distance the
   * finger has travelled downwards. The surface uses it to follow the
   * finger. Called with 0 when the gesture starts and ends.
   */
  onSwipeProgress?: (offsetPx: number) => void
  /**
   * Which axes may commit. `'horizontal'` (the default) is the original
   * behaviour and is unchanged; `'vertical'` commits only a downward
   * swipe; `'both'` commits either.
   */
  axis?: SwipeAxis
  /**
   * Ignore a gesture that *starts* inside a scrollable region — the
   * scroller owns it. A scroll inside a modal's list must scroll the
   * list, not dismiss the modal.
   */
  ignoreScrollable?: boolean
  /**
   * Ignore a gesture that starts inside an element marked
   * `data-swipe-dismiss-ignore`.
   *
   * The scroller rule above only bites when the region is actually
   * overflowing, so a list that fits does not stop the dismissal. A region
   * that owns a gesture of its own — the Stanza Selector's grid, where a
   * hold-and-swipe chooses a run of verses — says so with the attribute,
   * and the dismissal stays out of it whatever the content's height.
   */
  ignoreDismissAttribute?: string
  /**
   * A vertical dismissal slower than this (in milliseconds) is a scroll,
   * not a dismissal, and is rejected.
   */
  maxDurationMs?: number
  /** default true */
  enabled?: boolean
}

/**
 * useSwipeGesture — hand-rolled swipe-gesture hook (MOBILE-10).
 *
 * No gesture library exists in package.json; this hook is intentionally
 * dependency-free. Mirrors useMediaQuery.ts's file shape: single exported
 * function, one useEffect, SSR guard, cleanup on return.
 *
 * Attaches passive touchstart/touchmove/touchend listeners to `ref.current`.
 * A swipe only "commits" (fires onSwipeLeft/onSwipeRight) when:
 *  - the drag direction locks horizontal — `Math.abs(dx) > Math.abs(dy) * 1.5`
 *    — after the first ~10px of movement, AND
 *  - the final horizontal delta at touchend is `>= 50` px (COMMIT_PX).
 *
 * Default is never blocked on any of the three listeners — vertical
 * scroll-hide detection elsewhere in the app must keep working.
 *
 * Issue #171 adds a *vertical* mode on the same machinery: the direction
 * lock, the commit threshold and the axis ratio are shared, and the
 * horizontal behaviour is untouched. A downward swipe commits when the
 * vertical axis is locked, the distance is at least COMMIT_PX, the
 * gesture was fast enough, and it did not start inside a scroller.
 */
export function useSwipeGesture(
  ref: RefObject<HTMLElement | null>,
  {
    onSwipeLeft,
    onSwipeRight,
    onSwipeDown,
    onSwipeProgress,
    axis = 'horizontal',
    ignoreScrollable = false,
    ignoreDismissAttribute,
    maxDurationMs,
    enabled = true,
  }: SwipeOptions,
): void {
  useEffect(() => {
    if (!enabled) return
    if (typeof window === 'undefined') return
    const el = ref.current
    if (!el) return

    const COMMIT_PX = 50
    const DIR_LOCK_RATIO = 1.5
    const DIR_LOCK_START_PX = 10

    let startX = 0
    let startY = 0
    let startTime = 0
    let locked: 'none' | 'horizontal' | 'vertical' = 'none'
    // A gesture that began inside a scrollable region belongs to that
    // scroller, not to us.
    let scrollBlocked = false

    function isScrollable(node: HTMLElement): boolean {
      const overflowY = window.getComputedStyle(node).overflowY
      if (overflowY !== 'auto' && overflowY !== 'scroll') return false
      return node.scrollHeight > node.clientHeight + 1
    }

    function startsInsideScroller(target: EventTarget | null): boolean {
      let node = target instanceof Element ? target : null
      while (node) {
        if (node instanceof HTMLElement && isScrollable(node)) return true
        if (node === el) break
        node = node.parentElement
      }
      return false
    }

    /**
     * A gesture that starts inside a region that says so is that region's.
     */
    function startsInsideIgnoredRegion(target: EventTarget | null): boolean {
      if (!ignoreDismissAttribute) return false
      let node = target instanceof Element ? target : null
      while (node) {
        if (node instanceof HTMLElement && node.hasAttribute(ignoreDismissAttribute)) return true
        if (node === el) break
        node = node.parentElement
      }
      return false
    }

    function onTouchStart(e: TouchEvent) {
      const touch = e.touches[0]
      if (!touch) return
      startX = touch.clientX
      startY = touch.clientY
      startTime = e.timeStamp
      locked = 'none'
      scrollBlocked =
        (ignoreScrollable && startsInsideScroller(e.target)) ||
        startsInsideIgnoredRegion(e.target)
      onSwipeProgress?.(0)
    }

    function onTouchMove(e: TouchEvent) {
      const touch = e.touches[0]
      if (!touch) return
      const dx = touch.clientX - startX
      const dy = touch.clientY - startY
      if (locked === 'none' && Math.hypot(dx, dy) > DIR_LOCK_START_PX) {
        locked = Math.abs(dx) > Math.abs(dy) * DIR_LOCK_RATIO ? 'horizontal' : 'vertical'
      }
      // The drag owns the vertical axis only once it has locked — and only
      // when the gesture did not begin inside a scroller. A scroll inside a
      // list belongs to the list, so the surface must not follow the finger
      // for it either (and must not be left displaced when the browser
      // cancels the touch to scroll).
      if (locked === 'vertical' && axis !== 'horizontal' && dy > 0 && !scrollBlocked) {
        onSwipeProgress?.(Math.min(dy, 400))
      }
    }

    /**
     * The browser took the gesture away — usually because it started
     * scrolling. Nothing is committed, and the surface must go back to where
     * it was: without this the surface would stay pushed down for ever.
     */
    function onTouchCancel() {
      locked = 'none'
      scrollBlocked = false
      onSwipeProgress?.(0)
    }

    function onTouchEnd(e: TouchEvent) {
      const touch = e.changedTouches[0]
      if (!touch) return
      const dx = touch.clientX - startX
      const dy = touch.clientY - startY

      if (locked === 'horizontal') {
        onSwipeProgress?.(0)
        // A vertical-only hook never commits a horizontal swipe.
        if (axis === 'vertical') return
        if (Math.abs(dx) < COMMIT_PX) return
        if (dx < 0) {
          onSwipeLeft?.()
        } else if (dx > 0) {
          onSwipeRight?.()
        }
        return
      }

      if (locked !== 'vertical' || axis === 'horizontal') {
        onSwipeProgress?.(0)
        return
      }
      // A scroll inside a panel is not a dismissal.
      if (scrollBlocked) {
        onSwipeProgress?.(0)
        return
      }
      // Only downward dismisses.
      if (dy <= 0) {
        onSwipeProgress?.(0)
        return
      }
      if (dy < COMMIT_PX) {
        onSwipeProgress?.(0)
        return
      }
      // Too slow to be a dismissal — that is a scroll.
      if (maxDurationMs !== undefined && e.timeStamp - startTime > maxDurationMs) {
        onSwipeProgress?.(0)
        return
      }
      // Committed. The offset is deliberately *not* reset here: the caller
      // animates the surface away from where the finger left it.
      onSwipeDown?.()
    }

    el.addEventListener('touchstart', onTouchStart, { passive: true })
    el.addEventListener('touchmove', onTouchMove, { passive: true })
    el.addEventListener('touchend', onTouchEnd, { passive: true })
    el.addEventListener('touchcancel', onTouchCancel, { passive: true })

    return () => {
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchCancel)
    }
  }, [
    ref,
    enabled,
    onSwipeLeft,
    onSwipeRight,
    onSwipeDown,
    onSwipeProgress,
    axis,
    ignoreScrollable,
    ignoreDismissAttribute,
    maxDurationMs,
  ])
}
