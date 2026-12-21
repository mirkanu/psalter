// @vitest-environment jsdom
// #192 — the recording panel.
//
// The panel is the surface a 16:9 recording is played in, because the sing
// view's mini bar is 80 pixels tall and a 16:9 embed is 219 pixels tall on
// a 390 pixel phone.
//
// It closes three ways — a tap outside the recording, the Escape key, and a
// swipe down — and it is an overlay: it is rendered in a portal on
// document.body, so it adds nothing to the document and cannot be moved by
// a transformed ancestor.
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react'
import { RecordingPanel } from '@/components/recording/RecordingPanel'

function makeTouchEvent(
  type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel',
  point: { clientX: number; clientY: number },
) {
  const key = type === 'touchend' ? 'changedTouches' : 'touches'
  return new TouchEvent(type, {
    [key]: [point],
    bubbles: true,
    cancelable: true,
  } as unknown as TouchEventInit)
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('RecordingPanel', () => {
  it('renders nothing when it is closed', () => {
    render(
      <RecordingPanel open={false} onClose={() => {}} title="Recording: Ostend">
        <iframe title="recording" />
      </RecordingPanel>,
    )
    expect(document.querySelector('[data-recording-panel]')).toBeNull()
  })

  it('renders in a portal on the document body, not in place', async () => {
    const { container } = render(
      <RecordingPanel open onClose={() => {}} title="Recording: Ostend">
        <iframe title="recording" />
      </RecordingPanel>,
    )
    await waitFor(() => expect(document.querySelector('[data-recording-panel]')).not.toBeNull())
    expect(container.querySelector('[data-recording-panel]')).toBeNull()
    expect(document.body.querySelector('[data-recording-panel]')).not.toBeNull()
  })

  it('closes on the Escape key', async () => {
    const onClose = vi.fn()
    render(
      <RecordingPanel open onClose={onClose} title="Recording: Ostend">
        <iframe title="recording" />
      </RecordingPanel>,
    )
    await waitFor(() => expect(document.querySelector('[data-recording-panel]')).not.toBeNull())
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })

  it('closes on a tap outside the recording', async () => {
    const onClose = vi.fn()
    render(
      <RecordingPanel open onClose={onClose} title="Recording: Ostend">
        <iframe title="recording" />
      </RecordingPanel>,
    )
    await waitFor(() => expect(document.querySelector('[data-recording-panel]')).not.toBeNull())
    fireEvent.click(document.querySelector('[data-recording-panel]')!)
    expect(onClose).toHaveBeenCalled()
  })

  it('does not close when the recording itself is tapped', async () => {
    const onClose = vi.fn()
    render(
      <RecordingPanel open onClose={onClose} title="Recording: Ostend">
        <iframe title="recording" />
      </RecordingPanel>,
    )
    await waitFor(() => expect(document.querySelector('[data-recording-panel]')).not.toBeNull())
    fireEvent.click(document.querySelector('[data-recording-panel-surface]')!)
    expect(onClose).not.toHaveBeenCalled()
  })

  it('closes on a downward swipe', async () => {
    // The swipe is touch-only, and the hook detects touch after mount.
    Object.defineProperty(navigator, 'maxTouchPoints', { value: 1, configurable: true })
    const onClose = vi.fn()
    render(
      <RecordingPanel open onClose={onClose} title="Recording: Ostend">
        <iframe title="recording" />
      </RecordingPanel>,
    )
    await waitFor(() => expect(document.querySelector('[data-recording-panel]')).not.toBeNull())
    const surface = document.querySelector('[data-recording-panel-surface]')!
    surface.dispatchEvent(makeTouchEvent('touchstart', { clientX: 200, clientY: 100 }))
    surface.dispatchEvent(makeTouchEvent('touchmove', { clientX: 200, clientY: 260 }))
    surface.dispatchEvent(makeTouchEvent('touchend', { clientX: 200, clientY: 260 }))
    // The surface slides away first, then closes.
    await waitFor(() => expect(onClose).toHaveBeenCalled(), { timeout: 2000 })
  })
})
