// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, fireEvent } from '@testing-library/react'

const { prefetch } = vi.hoisted(() => ({ prefetch: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch }),
}))

import { PsalmNumberBox } from './PsalmNumberBox'

beforeEach(() => {
  prefetch.mockClear()
})

const basePsalm = {
  id: 6,
  displayLabel: '6',
  slug: '6',
  firstLine: 'Lord, in thy wrath rebuke me not',
  meter: 'CM' as string | null,
}

describe('PsalmNumberBox — Gap 4b meter rendering', () => {
  it('renders no meter when showMeter is false', () => {
    const { container } = render(
      <PsalmNumberBox
        psalm={{ ...basePsalm, meter: 'LM (long meter, 88 88)' }}
        isTopResult={false}
        showFirstLine={false}
        showMeter={false}
        snippet={null}
        query=""
      />
    )
    expect(container.querySelector('[data-meter]')).toBeNull()
    expect((container.querySelector('[data-psalm-box]') as HTMLElement).className).toContain('h-12')
  })

  it('abbreviates the meter it renders', () => {
    const { container } = render(
      <PsalmNumberBox
        psalm={{ ...basePsalm, meter: 'LM (long meter, 88 88)' }}
        isTopResult={false}
        showFirstLine={false}
        showMeter={true}
        snippet={null}
        query=""
      />
    )
    const meterSpan = container.querySelector('[data-meter]') as HTMLElement
    expect(meterSpan.textContent).toBe('LM')
    expect(container.innerHTML).not.toContain('LM (long meter, 88 88)')
  })

  it('never positions the meter absolutely', () => {
    const { container } = render(
      <PsalmNumberBox
        psalm={{ ...basePsalm, meter: 'LM (long meter, 88 88)' }}
        isTopResult={false}
        showFirstLine={false}
        showMeter={true}
        snippet={null}
        query=""
      />
    )
    const meterSpan = container.querySelector('[data-meter]') as HTMLElement
    expect(meterSpan.className).not.toContain('absolute')
    expect(meterSpan.className).not.toContain('top-1')
  })

  it('a meter alone makes the box content-bearing', () => {
    const { container } = render(
      <PsalmNumberBox
        psalm={{ ...basePsalm, firstLine: null, meter: 'LM (long meter, 88 88)' }}
        isTopResult={false}
        showFirstLine={false}
        showMeter={true}
        snippet={null}
        query=""
      />
    )
    const box = container.querySelector('[data-psalm-box]') as HTMLElement
    expect(box.className).toContain('flex flex-col')
    expect(box.className).toContain('min-h-[44px]')
    expect(box.className).not.toContain('h-12')
  })

  it('keeps HM and long numeric patterns intact', () => {
    const { container: hmContainer } = render(
      <PsalmNumberBox
        psalm={{ ...basePsalm, meter: '66 66 88' }}
        isTopResult={false}
        showFirstLine={false}
        showMeter={true}
        snippet={null}
        query=""
      />
    )
    const hmSpan = hmContainer.querySelector('[data-meter]') as HTMLElement
    expect(hmSpan.textContent).toBe('HM')

    const { container: numericContainer } = render(
      <PsalmNumberBox
        psalm={{ ...basePsalm, meter: '10 10 10 10 10' }}
        isTopResult={false}
        showFirstLine={false}
        showMeter={true}
        snippet={null}
        query=""
      />
    )
    const numericSpan = numericContainer.querySelector('[data-meter]') as HTMLElement
    expect(numericSpan.textContent).toBe('10 10 10 10 10')
    expect(numericSpan.className).not.toContain('truncate')
    expect(numericSpan.className).not.toContain('text-ellipsis')
  })
})

describe('PsalmNumberBox — tap-imminent prefetch (issue #150)', () => {
  it('prefetched nothing on render', () => {
    render(
      <PsalmNumberBox
        psalm={basePsalm}
        isTopResult={false}
        showFirstLine={false}
        showMeter={false}
        snippet={null}
        query=""
      />
    )
    expect(prefetch).not.toHaveBeenCalled()
  })

  it('prefetches its own route when the pointer goes down on it', () => {
    const { container } = render(
      <PsalmNumberBox
        psalm={basePsalm}
        isTopResult={false}
        showFirstLine={false}
        showMeter={false}
        snippet={null}
        query=""
      />
    )
    const box = container.querySelector('[data-psalm-box]') as HTMLElement
    fireEvent.pointerDown(box)
    expect(prefetch).toHaveBeenCalledTimes(1)
    expect(prefetch.mock.calls[0][0]).toBe('/psalms/6')
  })

  it('prefetches its own route when it takes keyboard focus', () => {
    // Keyboard focus is `:focus-visible`; a mouse click also focuses, but
    // not focus-visibly, and must not trigger the focus prefetch.
    const matches = vi
      .spyOn(Element.prototype, 'matches')
      .mockImplementation((selector: string) => selector === ':focus-visible')
    try {
      const { container } = render(
        <PsalmNumberBox
          psalm={basePsalm}
          isTopResult={false}
          showFirstLine={false}
          showMeter={false}
          snippet={null}
          query=""
        />
      )
      const box = container.querySelector('[data-psalm-box]') as HTMLElement
      fireEvent.focus(box)
      expect(prefetch).toHaveBeenCalledTimes(1)
      expect(prefetch.mock.calls[0][0]).toBe('/psalms/6')
    } finally {
      matches.mockRestore()
    }
  })

  it('does not prefetch on a focus that is not focus-visible', () => {
    // A mouse click focuses the tile too, but the pointerdown has already
    // prefetched by then, and a focus that is not focus-visible must not
    // spend a request on its own.
    const matches = vi
      .spyOn(Element.prototype, 'matches')
      .mockImplementation(() => false)
    try {
      const { container } = render(
        <PsalmNumberBox
          psalm={basePsalm}
          isTopResult={false}
          showFirstLine={false}
          showMeter={false}
          snippet={null}
          query=""
        />
      )
      const box = container.querySelector('[data-psalm-box]') as HTMLElement
      fireEvent.focus(box)
      expect(prefetch).not.toHaveBeenCalled()
    } finally {
      matches.mockRestore()
    }
  })

  it('asks for a full prefetch, not the default partial one', () => {
    const { container } = render(
      <PsalmNumberBox
        psalm={basePsalm}
        isTopResult={false}
        showFirstLine={false}
        showMeter={false}
        snippet={null}
        query=""
      />
    )
    fireEvent.pointerDown(container.querySelector('[data-psalm-box]') as HTMLElement)
    // The default (PrefetchKind.AUTO) resolves to a partial prefetch that
    // stops at the nearest loading boundary - which for /psalms/[slug] is the
    // very segment we want warmed.
    expect(prefetch.mock.calls[0][1]).toEqual({ kind: 'full' })
  })

  it('prefetches one route per tile, not one per signal', () => {
    const { container } = render(
      <PsalmNumberBox
        psalm={basePsalm}
        isTopResult={false}
        showFirstLine={false}
        showMeter={false}
        snippet={null}
        query=""
      />
    )
    const box = container.querySelector('[data-psalm-box]') as HTMLElement
    fireEvent.pointerDown(box)
    fireEvent.pointerUp(box)
    fireEvent.pointerDown(box)
    expect(prefetch).toHaveBeenCalledTimes(1)
  })

  it('prefetched nothing for a selection that does not navigate', () => {
    const onClick = vi.fn()
    const { container } = render(
      <PsalmNumberBox
        psalm={basePsalm}
        isTopResult={false}
        showFirstLine={false}
        showMeter={false}
        snippet={null}
        query=""
        onClick={onClick}
      />
    )
    fireEvent.pointerDown(container.querySelector('[data-psalm-box]') as HTMLElement)
    expect(prefetch).not.toHaveBeenCalled()
  })

  it('prefetched the route a navigating selection leads to', () => {
    const onClick = vi.fn()
    const { container } = render(
      <PsalmNumberBox
        psalm={basePsalm}
        isTopResult={false}
        showFirstLine={false}
        showMeter={false}
        snippet={null}
        query=""
        onClick={onClick}
        prefetchHref="/psalms/6"
      />
    )
    fireEvent.pointerDown(container.querySelector('[data-psalm-box]') as HTMLElement)
    expect(prefetch).toHaveBeenCalledTimes(1)
    expect(prefetch.mock.calls[0][0]).toBe('/psalms/6')
  })
})
