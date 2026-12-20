// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest'
import { renderHook } from '@testing-library/react'
import { useSwipeGesture } from './useSwipeGesture'

function makeTouchEvent(
  type: 'touchstart' | 'touchmove' | 'touchend' | 'touchcancel',
  point: { clientX: number; clientY: number },
  timeStamp?: number,
) {
  const key = type === 'touchend' ? 'changedTouches' : 'touches'
  const event = new TouchEvent(type, {
    [key]: [point],
    bubbles: true,
    cancelable: true,
  } as unknown as TouchEventInit)
  if (timeStamp !== undefined) {
    Object.defineProperty(event, 'timeStamp', { configurable: true, value: timeStamp })
  }
  return event
}

function fireSwipe(el: HTMLElement, from: { x: number; y: number }, to: { x: number; y: number }) {
  el.dispatchEvent(makeTouchEvent('touchstart', { clientX: from.x, clientY: from.y }))
  el.dispatchEvent(makeTouchEvent('touchmove', { clientX: to.x, clientY: to.y }))
  el.dispatchEvent(makeTouchEvent('touchend', { clientX: to.x, clientY: to.y }))
}

function fireSwipeOverTime(
  el: HTMLElement,
  from: { x: number; y: number },
  to: { x: number; y: number },
  durationMs: number,
) {
  el.dispatchEvent(makeTouchEvent('touchstart', { clientX: from.x, clientY: from.y }, 1000))
  el.dispatchEvent(makeTouchEvent('touchmove', { clientX: to.x, clientY: to.y }, 1000 + durationMs / 2))
  el.dispatchEvent(makeTouchEvent('touchend', { clientX: to.x, clientY: to.y }, 1000 + durationMs))
}

describe('useSwipeGesture', () => {
  it('calls onSwipeLeft on a committed leftward horizontal swipe', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeLeft = vi.fn()
    const onSwipeRight = vi.fn()
    renderHook(() => useSwipeGesture(ref, { onSwipeLeft, onSwipeRight }))

    fireSwipe(el, { x: 200, y: 100 }, { x: 140, y: 105 })

    expect(onSwipeLeft).toHaveBeenCalledTimes(1)
    expect(onSwipeRight).not.toHaveBeenCalled()
  })

  it('calls onSwipeRight on a committed rightward horizontal swipe', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeLeft = vi.fn()
    const onSwipeRight = vi.fn()
    renderHook(() => useSwipeGesture(ref, { onSwipeLeft, onSwipeRight }))

    fireSwipe(el, { x: 140, y: 100 }, { x: 210, y: 102 })

    expect(onSwipeRight).toHaveBeenCalledTimes(1)
    expect(onSwipeLeft).not.toHaveBeenCalled()
  })

  it('does nothing when |dx| < 50px (below commit threshold)', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeLeft = vi.fn()
    const onSwipeRight = vi.fn()
    renderHook(() => useSwipeGesture(ref, { onSwipeLeft, onSwipeRight }))

    fireSwipe(el, { x: 200, y: 100 }, { x: 175, y: 100 })

    expect(onSwipeLeft).not.toHaveBeenCalled()
    expect(onSwipeRight).not.toHaveBeenCalled()
  })

  it('does nothing on a mostly-vertical drag (direction lock rejects it)', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeLeft = vi.fn()
    const onSwipeRight = vi.fn()
    renderHook(() => useSwipeGesture(ref, { onSwipeLeft, onSwipeRight }))

    fireSwipe(el, { x: 100, y: 100 }, { x: 160, y: 300 })

    expect(onSwipeLeft).not.toHaveBeenCalled()
    expect(onSwipeRight).not.toHaveBeenCalled()
  })

  it('attaches no listeners and fires no callbacks when enabled is false', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const addSpy = vi.spyOn(el, 'addEventListener')
    const ref = { current: el }
    const onSwipeLeft = vi.fn()
    const onSwipeRight = vi.fn()
    renderHook(() => useSwipeGesture(ref, { onSwipeLeft, onSwipeRight, enabled: false }))

    expect(addSpy).not.toHaveBeenCalled()

    fireSwipe(el, { x: 200, y: 100 }, { x: 140, y: 105 })

    expect(onSwipeLeft).not.toHaveBeenCalled()
    expect(onSwipeRight).not.toHaveBeenCalled()
  })
})

// Issue #171 — the vertical mode, used by the swipe-to-dismiss surfaces.
describe('useSwipeGesture — vertical mode', () => {
  it('calls onSwipeDown on a committed downward swipe', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeDown = vi.fn()
    renderHook(() => useSwipeGesture(ref, { axis: 'vertical', onSwipeDown }))

    fireSwipe(el, { x: 200, y: 100 }, { x: 205, y: 220 })

    expect(onSwipeDown).toHaveBeenCalledTimes(1)
  })

  it('does nothing on an upward swipe', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeDown = vi.fn()
    renderHook(() => useSwipeGesture(ref, { axis: 'vertical', onSwipeDown }))

    fireSwipe(el, { x: 200, y: 300 }, { x: 205, y: 150 })

    expect(onSwipeDown).not.toHaveBeenCalled()
  })

  it('does nothing on a sideways swipe', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeDown = vi.fn()
    renderHook(() => useSwipeGesture(ref, { axis: 'vertical', onSwipeDown }))

    fireSwipe(el, { x: 100, y: 100 }, { x: 260, y: 105 })

    expect(onSwipeDown).not.toHaveBeenCalled()
  })

  it('does nothing when the swipe is shorter than the commit threshold', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeDown = vi.fn()
    renderHook(() => useSwipeGesture(ref, { axis: 'vertical', onSwipeDown }))

    fireSwipe(el, { x: 200, y: 100 }, { x: 200, y: 140 })

    expect(onSwipeDown).not.toHaveBeenCalled()
  })

  it('does nothing when the swipe is too slow to be a dismissal', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeDown = vi.fn()
    renderHook(() =>
      useSwipeGesture(ref, { axis: 'vertical', onSwipeDown, maxDurationMs: 700 }),
    )

    fireSwipeOverTime(el, { x: 200, y: 100 }, { x: 200, y: 220 }, 2000)

    expect(onSwipeDown).not.toHaveBeenCalled()
  })

  it('ignores a gesture that starts inside a scrollable region', () => {
    const el = document.createElement('div')
    const scroller = document.createElement('div')
    scroller.style.overflowY = 'auto'
    // jsdom does no layout, so the scroller's dimensions are stated here.
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 1000 })
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 200 })
    el.appendChild(scroller)
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeDown = vi.fn()
    renderHook(() =>
      useSwipeGesture(ref, { axis: 'vertical', onSwipeDown, ignoreScrollable: true }),
    )

    scroller.dispatchEvent(
      makeTouchEvent('touchstart', { clientX: 200, clientY: 100 }),
    )
    scroller.dispatchEvent(
      makeTouchEvent('touchmove', { clientX: 200, clientY: 220 }),
    )
    scroller.dispatchEvent(
      makeTouchEvent('touchend', { clientX: 200, clientY: 220 }),
    )

    expect(onSwipeDown).not.toHaveBeenCalled()
  })

  it('reports the drag offset while the finger moves', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeProgress = vi.fn()
    renderHook(() =>
      useSwipeGesture(ref, { axis: 'vertical', onSwipeProgress }),
    )

    el.dispatchEvent(makeTouchEvent('touchstart', { clientX: 200, clientY: 100 }))
    el.dispatchEvent(makeTouchEvent('touchmove', { clientX: 200, clientY: 160 }))

    expect(onSwipeProgress).toHaveBeenCalledWith(60)
  })

  it('resets the offset when a release does not commit', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeProgress = vi.fn()
    renderHook(() =>
      useSwipeGesture(ref, { axis: 'vertical', onSwipeProgress }),
    )

    el.dispatchEvent(makeTouchEvent('touchstart', { clientX: 200, clientY: 100 }))
    el.dispatchEvent(makeTouchEvent('touchmove', { clientX: 200, clientY: 130 }))
    el.dispatchEvent(makeTouchEvent('touchend', { clientX: 200, clientY: 130 }))

    expect(onSwipeProgress).toHaveBeenLastCalledWith(0)
  })

  it('leaves the offset where the finger left it when the swipe commits', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeProgress = vi.fn()
    const onSwipeDown = vi.fn()
    renderHook(() =>
      useSwipeGesture(ref, { axis: 'vertical', onSwipeProgress, onSwipeDown }),
    )

    el.dispatchEvent(makeTouchEvent('touchstart', { clientX: 200, clientY: 100 }))
    el.dispatchEvent(makeTouchEvent('touchmove', { clientX: 200, clientY: 160 }))
    el.dispatchEvent(makeTouchEvent('touchend', { clientX: 200, clientY: 220 }))

    // The caller animates the surface away from here — so the offset is not
    // reset behind its back.
    expect(onSwipeDown).toHaveBeenCalledTimes(1)
    expect(onSwipeProgress).toHaveBeenLastCalledWith(60)
  })

  it('does not follow the finger for a gesture that began inside a scroller', () => {
    const el = document.createElement('div')
    const scroller = document.createElement('div')
    scroller.style.overflowY = 'auto'
    Object.defineProperty(scroller, 'scrollHeight', { configurable: true, value: 1000 })
    Object.defineProperty(scroller, 'clientHeight', { configurable: true, value: 200 })
    el.appendChild(scroller)
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeProgress = vi.fn()
    const onSwipeDown = vi.fn()
    renderHook(() =>
      useSwipeGesture(ref, {
        axis: 'vertical',
        onSwipeProgress,
        onSwipeDown,
        ignoreScrollable: true,
      }),
    )

    scroller.dispatchEvent(
      makeTouchEvent('touchstart', { clientX: 200, clientY: 100 }),
    )
    scroller.dispatchEvent(
      makeTouchEvent('touchmove', { clientX: 200, clientY: 180 }),
    )

    // Only the reset to 0 — the surface must not follow the finger.
    expect(onSwipeProgress).toHaveBeenCalledTimes(1)
    expect(onSwipeProgress).toHaveBeenCalledWith(0)
    expect(onSwipeDown).not.toHaveBeenCalled()
  })

  it('returns the surface to rest when the browser cancels the touch', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeProgress = vi.fn()
    const onSwipeDown = vi.fn()
    renderHook(() =>
      useSwipeGesture(ref, { axis: 'vertical', onSwipeProgress, onSwipeDown }),
    )

    el.dispatchEvent(makeTouchEvent('touchstart', { clientX: 200, clientY: 100 }))
    el.dispatchEvent(makeTouchEvent('touchmove', { clientX: 200, clientY: 180 }))
    expect(onSwipeProgress).toHaveBeenLastCalledWith(80)

    el.dispatchEvent(
      makeTouchEvent('touchcancel', { clientX: 200, clientY: 180 }),
    )

    // The surface must not be left pushed down for ever.
    expect(onSwipeProgress).toHaveBeenLastCalledWith(0)
    expect(onSwipeDown).not.toHaveBeenCalled()
  })

  it('leaves the horizontal behaviour alone when the axis is vertical', () => {
    const el = document.createElement('div')
    document.body.appendChild(el)
    const ref = { current: el }
    const onSwipeLeft = vi.fn()
    const onSwipeRight = vi.fn()
    const onSwipeDown = vi.fn()
    renderHook(() =>
      useSwipeGesture(ref, { axis: 'vertical', onSwipeLeft, onSwipeRight, onSwipeDown }),
    )

    fireSwipe(el, { x: 200, y: 100 }, { x: 140, y: 105 })

    expect(onSwipeLeft).not.toHaveBeenCalled()
    expect(onSwipeRight).not.toHaveBeenCalled()
    expect(onSwipeDown).not.toHaveBeenCalled()
  })
})
