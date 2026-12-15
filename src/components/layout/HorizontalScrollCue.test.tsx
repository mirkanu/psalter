// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { HorizontalScrollCue } from '@/components/layout/HorizontalScrollCue'

// jsdom does not implement ResizeObserver.
if (typeof window !== 'undefined' && !window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

afterEach(() => {
  cleanup()
})

/**
 * Render the cue around a scroll container whose measurements we control.
 * jsdom reports 0 for scrollWidth/clientWidth, so both are defined on the
 * element as it is attached (the callback ref runs before the effect).
 */
function renderCue({ scrollWidth, clientWidth }: { scrollWidth: number; clientWidth: number }) {
  const ref = { current: null as HTMLElement | null }
  const utils = render(
    <HorizontalScrollCue scrollRef={ref}>
      <div
        ref={(node) => {
          ref.current = node
          if (node) {
            Object.defineProperty(node, 'scrollWidth', { value: scrollWidth, configurable: true })
            Object.defineProperty(node, 'clientWidth', { value: clientWidth, configurable: true })
          }
        }}
      >
        tabs
      </div>
    </HorizontalScrollCue>,
  )
  return { ...utils, ref }
}

describe('HorizontalScrollCue', () => {
  it('shows nothing when the strip fits', async () => {
    const { container, ref } = renderCue({ scrollWidth: 300, clientWidth: 300 })
    await waitFor(() => {
      expect(container.querySelector('[data-scroll-cue-hint]')).toBeNull()
    })
    expect(container.querySelector('[data-scroll-cue]')).toBeNull()
  })

  it('announces that the strip continues when it overflows', async () => {
    const { container, ref } = renderCue({ scrollWidth: 500, clientWidth: 300 })
    await waitFor(() => {
      expect(container.querySelector('[data-scroll-cue-hint]')).not.toBeNull()
    })
    // The fade is on the strip, so it travels with a sticky strip and does
    // not reach the hint below it. (jsdom does not implement the mask-image
    // property, so the fade itself is verified in the browser, on the
    // preview.)
    const cue = container.querySelector('[data-scroll-cue="more"]')
    expect(cue).not.toBeNull()
  })

  it('drops the cue once the strip has been scrolled to its end', async () => {
    const { container, ref } = renderCue({ scrollWidth: 500, clientWidth: 300 })
    await waitFor(() => {
      expect(container.querySelector('[data-scroll-cue-hint]')).not.toBeNull()
    })
    await act(async () => {
      ref.current!.scrollLeft = 200
      ref.current!.dispatchEvent(new Event('scroll'))
    })
    await waitFor(() => {
      expect(container.querySelector('[data-scroll-cue-hint]')).toBeNull()
    })
    expect(container.querySelector('[data-scroll-cue]')).toBeNull()
  })

  it('keeps the hint below the strip, never on top of an item', async () => {
    const { container, ref } = renderCue({ scrollWidth: 500, clientWidth: 300 })
    await waitFor(() => {
      expect(container.querySelector('[data-scroll-cue-hint]')).not.toBeNull()
    })
    const hint = container.querySelector('[data-scroll-cue-hint]')!
    // The hint is a sibling of the strip, not inside it.
    expect(hint.parentElement).toBe(container.querySelector('[data-scroll-cue="more"]'))
    expect(ref.current!.contains(hint)).toBe(false)
  })
})
