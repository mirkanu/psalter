'use client'

/**
 * RecordingPanel — the surface a recording that does not fit the mini bar
 * is played in.
 *
 * The sing view's mini bar is 80 pixels tall in recording mode, and a 16:9
 * YouTube embed is 219 pixels tall on a 390 pixel phone. It does not fit,
 * and the bar's height is not a thing that can be changed: the sing view
 * reserves exactly the bar's height at the bottom of its scrolling region,
 * and that region is already `100dvh` minus the chrome. A 219 pixel bar
 * would eat a third of the sing view.
 *
 * So the recording is offered in a panel instead: a full-viewport surface
 * holding the recording at its own aspect ratio, opened from the bar.
 *
 * **It is an overlay, and it changes nothing.** It is rendered in a portal
 * on `document.body`, so it cannot be moved by a transformed ancestor and
 * it adds nothing to the document: the sing view's height, its scroll
 * region and the visitor's place in the psalm are exactly as they were
 * before it opened. The sing view's document still does not scroll.
 *
 * It closes three ways — a tap outside the recording, the Escape key, and
 * a swipe down — reusing the repo's own swipe hook, so it obeys the same
 * direction lock and the same reduced-motion rule as the modals.
 */

import { useEffect, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { useSwipeToDismiss } from '@/hooks/useSwipeToDismiss'
import { SwipeDismissGrabber } from '@/components/SwipeDismissGrabber'

export interface RecordingPanelProps {
  /** Whether the panel is open. */
  open: boolean
  /** Called when the panel should close. */
  onClose: () => void
  /** The recording's name, for the panel's title. */
  title: string
  /** The recording itself. */
  children: ReactNode
  /** Shown under the recording — the lyrics disclaimer. */
  footer?: ReactNode
}

export function RecordingPanel({
  open,
  onClose,
  title,
  children,
  footer,
}: RecordingPanelProps) {
  // The panel is rendered in a portal, so it is mounted after the first
  // render: the server's render and the first client render must agree.
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])

  const { ref } = useSwipeToDismiss(onClose, { enabled: open })

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [open, onClose])

  if (!open || !mounted || typeof document === 'undefined') return null

  return createPortal(
    <div
      data-recording-panel
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[100] flex flex-col bg-background/95 psalter-frost backdrop-blur-sm"
      onClick={onClose}
    >
      <div className="flex items-center justify-between gap-2 px-3 pt-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{title}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the recording"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:text-foreground active:scale-[0.95]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-start justify-center px-3 pt-4 md:items-center md:pt-3">
        <div
          ref={ref}
          onClick={(event) => event.stopPropagation()}
          className="w-full max-w-3xl"
          data-recording-panel-surface
        >
          <SwipeDismissGrabber />
          <div className="mt-2 aspect-video w-full overflow-hidden rounded-lg border border-border bg-black">
            {children}
          </div>
          {footer ? (
            <p className="mt-2 text-xs italic text-muted-foreground" data-recording-disclaimer>
              {footer}
            </p>
          ) : null}
        </div>
      </div>
    </div>,
    document.body,
  )
}
