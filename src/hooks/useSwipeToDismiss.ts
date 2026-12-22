'use client'

/**
 * useSwipeToDismiss — the one shared swipe-to-dismiss mechanism (issue #171).
 *
 * Three surfaces use it: the onboarding tour's bubble, the psalm picker
 * modal and the tune picker modal. It is the vertical mode of the repo's
 * own `useSwipeGesture` hook, plus the four things that mode needs and
 * that the hook itself should not know about:
 *
 *  - **Touch only.** Detected after mount (`'ontouchstart' in window ||
 *    navigator.maxTouchPoints > 0`), the way `SingingView.tsx` does it, so
 *    nothing reads `window` during render and the server render is the same
 *    for everyone.
 *  - **The surface follows the finger.** While the drag is in progress the
 *    offset is written to the element as `--swipe-dy`, and the surface's own
 *    CSS reads it. No React re-render per touchmove, which matters: the
 *    psalm picker holds the whole psalm list.
 *  - **It comes back.** A drag that is released too early, too slowly or in
 *    the wrong direction springs back to where it was, rather than
 *    snapping.
 *  - **It goes away.** A committed swipe slides the surface off the screen
 *    and only then closes it, so the dismissal is something you watch
 *    rather than something that happens to you.
 *
 * **Reduced motion.** When the visitor has asked for reduced motion the
 * surface does *not* follow the finger — the gesture follows the surface
 * instead, and the surface simply closes.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSwipeGesture } from './useSwipeGesture'
import { useMediaQuery } from './useMediaQuery'

/** How long the surface takes to slide away or spring back. */
const RELEASE_MS = 240

/** The class that puts the transition on the surface's transform. */
const SPRING_CLASS = 'swipe-spring'

export interface SwipeToDismissOptions {
  /** Set false to switch the gesture off (e.g. a surface that is not open). */
  enabled?: boolean
  /** How long a dismissal may take, in milliseconds. Default 700. */
  maxDurationMs?: number
  /**
   * The attribute that marks a region as owning its own gestures.
   *
   * A dismissal that starts inside such a region is not a dismissal: the
   * Stanza Selector's grid holds and swipes to choose a run of verses, and a
   * dismissal would take the modal away in the middle of that.
   */
  ignoreDismissAttribute?: string
}

/** The attribute a region carries when it owns its own gestures. */
export const SWIPE_DISMISS_IGNORE_ATTRIBUTE = 'data-swipe-dismiss-ignore'

export interface SwipeToDismiss {
  /** Attach to the surface element. */
  ref: (el: HTMLElement | null) => void
  /** True when the device reports touch input. */
  isTouch: boolean
  /** True when the visitor has asked for reduced motion. */
  reducedMotion: boolean
}

export function useSwipeToDismiss(
  onDismiss: () => void,
  {
    enabled = true,
    maxDurationMs = 700,
    ignoreDismissAttribute = SWIPE_DISMISS_IGNORE_ATTRIBUTE,
  }: SwipeToDismissOptions = {},
): SwipeToDismiss {
  const [node, setNode] = useState<HTMLElement | null>(null)
  const [isTouch, setIsTouch] = useState(false)
  // The house's own media-query hook — it guards a missing matchMedia.
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  const elementRef = useRef<HTMLElement | null>(null)
  const dismissRef = useRef(onDismiss)
  dismissRef.current = onDismiss
  // The offset the finger is at, so a release can start from there.
  const offsetRef = useRef(0)

  const setRef = useCallback((el: HTMLElement | null) => {
    elementRef.current = el
    setNode(el)
  }, [])

  // Touch is detected after mount, never during render.
  useEffect(() => {
    setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0)
  }, [])

  /**
   * Put the transition on the surface, move it, and take the transition off
   * again once it has settled.
   *
   * The transition class is added and the offset changed in separate frames
   * (the reflow forces the browser to notice the new transition property
   * before the value moves), otherwise the change would be instant.
   */
  const release = useCallback((targetOffset: number) => {
    const el = elementRef.current
    if (!el) return
    el.classList.add(SPRING_CLASS)
    // Force the browser to take the new transition property on board.
    void el.offsetHeight
    el.style.setProperty('--swipe-dy', `${targetOffset}px`)
    window.setTimeout(() => {
      el.classList.remove(SPRING_CLASS)
    }, RELEASE_MS + 40)
  }, [])

  const handleDismiss = useCallback(() => {
    const el = elementRef.current
    // Reduced motion: the surface does not slide away, it simply closes.
    if (!el || reducedMotion) {
      dismissRef.current?.()
      return
    }
    // Slide the surface off the screen, then close it.
    release(el.offsetHeight + 80)
    window.setTimeout(() => {
      dismissRef.current?.()
    }, RELEASE_MS)
  }, [release, reducedMotion])

  const handleProgress = useCallback((offset: number) => {
    const el = elementRef.current
    if (!el) return
    offsetRef.current = offset
    el.style.setProperty('--swipe-dy', `${offset}px`)
  }, [])

  // Under reduced motion the surface does not follow the finger.
  const progressRef = useRef<((offset: number) => void) | undefined>(handleProgress)
  progressRef.current = reducedMotion ? undefined : handleProgress

  const progress = useCallback((offset: number) => {
    if (offset === 0) {
      // A release that did not commit: the surface goes back to where it was.
      const el = elementRef.current
      if (el && offsetRef.current !== 0) {
        release(0)
        offsetRef.current = 0
        return
      }
      offsetRef.current = 0
      progressRef.current?.(0)
      return
    }
    progressRef.current?.(offset)
  }, [release])

  useSwipeGesture(elementRef, {
    axis: 'vertical',
    onSwipeDown: handleDismiss,
    onSwipeProgress: progress,
    ignoreScrollable: true,
    ignoreDismissAttribute,
    maxDurationMs,
    enabled: enabled && isTouch && node !== null,
  })

  // Leave no offset behind on unmount.
  useEffect(() => {
    return () => {
      elementRef.current?.style.removeProperty('--swipe-dy')
      elementRef.current?.classList.remove(SPRING_CLASS)
    }
  }, [])

  return { ref: setRef, isTouch, reducedMotion }
}
