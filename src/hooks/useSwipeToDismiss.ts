'use client'

/**
 * useSwipeToDismiss — the one shared swipe-to-dismiss mechanism (issue #171).
 *
 * Three surfaces use it: the onboarding tour's bubble, the psalm picker
 * modal and the tune picker modal. It is the vertical mode of the repo's
 * own `useSwipeGesture` hook, plus the three things that mode needs and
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
 *  - **Reduced motion.** When the visitor has asked for reduced motion the
 *    surface does *not* follow the finger — the gesture follows the surface
 *    instead, and the surface simply closes.
 */
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSwipeGesture } from './useSwipeGesture'
import { useMediaQuery } from './useMediaQuery'

export interface SwipeToDismissOptions {
  /** Set false to switch the gesture off (e.g. a surface that is not open). */
  enabled?: boolean
  /** How long a dismissal may take, in milliseconds. Default 700. */
  maxDurationMs?: number
}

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
  { enabled = true, maxDurationMs = 700 }: SwipeToDismissOptions = {},
): SwipeToDismiss {
  const [node, setNode] = useState<HTMLElement | null>(null)
  const [isTouch, setIsTouch] = useState(false)
  // The house's own media-query hook — it guards a missing matchMedia.
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)')

  const elementRef = useRef<HTMLElement | null>(null)
  const dismissRef = useRef(onDismiss)
  dismissRef.current = onDismiss

  const setRef = useCallback((el: HTMLElement | null) => {
    elementRef.current = el
    setNode(el)
  }, [])

  // Touch is detected after mount, never during render.
  useEffect(() => {
    setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0)
  }, [])

  const handleDismiss = useCallback(() => {
    dismissRef.current?.()
  }, [])

  const handleProgress = useCallback((offset: number) => {
    const el = elementRef.current
    if (!el) return
    el.style.setProperty('--swipe-dy', `${offset}px`)
  }, [])

  // Under reduced motion the surface does not follow the finger.
  const progressRef = useRef<((offset: number) => void) | undefined>(handleProgress)
  progressRef.current = reducedMotion ? undefined : handleProgress

  const progress = useCallback((offset: number) => {
    progressRef.current?.(offset)
  }, [])

  useSwipeGesture(elementRef, {
    axis: 'vertical',
    onSwipeDown: handleDismiss,
    onSwipeProgress: progress,
    ignoreScrollable: true,
    maxDurationMs,
    enabled: enabled && isTouch && node !== null,
  })

  // Leave no offset behind on unmount.
  useEffect(() => {
    return () => {
      elementRef.current?.style.removeProperty('--swipe-dy')
    }
  }, [])

  return { ref: setRef, isTouch, reducedMotion }
}
