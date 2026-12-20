'use client'

/**
 * SwipeDismissGrabber — the "you can swipe this away" mark (issue #171).
 *
 * The platform convention for a sheet that can be dragged down is a small
 * grabber: a short, rounded bar centred on the top edge. iOS puts it on
 * every sheet, Material bottom sheets put it on every bottom sheet, and it
 * is the quietest signal there is — a chevron would compete with the
 * close button in the corner, a grabber does not.
 *
 * It is drawn **only on touch devices**, because that is the only place the
 * swipe works at all: a mouse user has the close button, the backdrop and
 * Escape, and a handle they cannot drag would be a lie.
 *
 * The grabber is decorative (`aria-hidden`): it says nothing a screen
 * reader needs, and the surface's own close button carries the accessible
 * way out.
 */
import { useEffect, useState } from 'react'

export function SwipeDismissGrabber() {
  const [isTouch, setIsTouch] = useState(false)

  // Touch is detected after mount, never during render.
  useEffect(() => {
    setIsTouch('ontouchstart' in window || navigator.maxTouchPoints > 0)
  }, [])

  if (!isTouch) return null

  return (
    <div
      aria-hidden="true"
      data-swipe-grabber="true"
      className="mx-auto h-1 w-9 shrink-0 rounded-full bg-muted-foreground/30"
    />
  )
}
