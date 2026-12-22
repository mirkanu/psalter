// @vitest-environment jsdom
// The precenting bar and the sing view's region height.
//
// The sing view's region is a fixed height: it subtracts the chrome stacked
// above it from the viewport, and the notation scrolls inside what is left.
// The precenting bar is a third piece of chrome, and its height was not
// subtracted — so in precenting mode the region's bottom ran past the
// viewport, under the fixed bottom bar, and the last line of the lyrics was
// covered. The document also became scrollable, which the sing view is not
// supposed to be.
//
// The contract:
//   1. The sing view's region subtracts the precenting bar's height.
//   2. The bar's height is one number, shared by the bar, the loading
//      skeleton and the layout arithmetic.
import { describe, it, expect, vi, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup } from '@testing-library/react'
import { PrecentingBar } from '@/components/precent/PrecentingBar'
import { PRECENTING_BAR_HEIGHT } from '@/lib/precenting-bar'
import { SingingView } from '@/components/singing/SingingView'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/psalms/1',
  useSearchParams: () => new URLSearchParams(),
}))
vi.mock('@/components/notation/NotationRendererClient', () => ({
  NotationRendererClient: () => React.createElement('div'),
}))
vi.mock('@/components/singing/PsalmTopBarClient', () => ({
  PsalmTopBarClient: () => React.createElement('div'),
}))
vi.mock('@/components/singing/GlassBottomBar', () => ({ GlassBottomBar: () => null }))
vi.mock('@/components/singing/PlayMiniBarClient', () => ({ PlayMiniBarClient: () => null }))
vi.mock('@/components/singing/GearPopoverClient', () => ({ GearPopoverClient: () => null }))
vi.mock('@/components/singing/OnboardingTourClient', () => ({ OnboardingTourClient: () => null }))
vi.mock('@/components/PsalmPickerModalClient', () => ({ PsalmPickerModalClient: () => null }))
vi.mock('@/components/notation/FullscreenOverlay', () => ({ FullscreenOverlay: () => null }))
vi.mock('@/components/tune-picker/TunePickerDialog', () => ({
  TunePickerDialog: () => null,
}))
vi.mock('@/hooks/useMediaQuery', () => ({ useMediaQuery: () => false }))
vi.mock('@/hooks/useSwipeGesture', () => ({ useSwipeGesture: () => {} }))
vi.mock('@/lib/abc-phrase-meter-map', () => ({ phrasesForMeter: () => 4 }))
vi.mock('@/lib/inline-staff-gating', () => ({
  resolveStaffInlineApproved: () => true,
  shouldFallbackToSplit: () => false,
  computeInlineLayoutDisabled: () => false,
  computeScanToggleVisible: () => false,
}))
vi.mock('@/lib/device', () => ({
  isIOSDevice: () => false,
  isStandaloneDisplayMode: () => false,
  isPhoneDevice: () => false,
}))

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

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia
}

const baseProps: React.ComponentProps<typeof SingingView> = {
  psalm: {
    id: 1,
    displayLabel: '1',
    slug: '1',
    bibleTitle: null,
  } as unknown as React.ComponentProps<typeof SingingView>['psalm'],
  currentSlug: '1',
  prevSlug: null,
  nextSlug: null,
  primaryTune: null,
  alternateTunes: [],
  editoriallyLinkedTuneIds: [],
  meter: 'CM',
  stanzaMeter: 'CM',
  lyrics: '',
  lyricsStructured: null,
  psalmListRows: [],
  studyHref: '/psalms/1/study',
} as unknown as React.ComponentProps<typeof SingingView>

describe('the precenting bar', () => {
  it('has the height the layout arithmetic uses', () => {
    const { container } = render(<PrecentingBar setId={1} pos={1} total={3} />)
    const bar = container.firstElementChild as HTMLElement
    expect(bar.style.height).toBe(`${PRECENTING_BAR_HEIGHT}px`)
  })

  it("is subtracted from the sing view's region height", () => {
    const { container } = render(<SingingView {...baseProps} />)
    const main = container.querySelector('main[data-notation-region]') as HTMLElement
    expect(main).not.toBeNull()
    // The height is a Tailwind arbitrary value, so the variable is in the
    // class list; the hidden-top-bar height is an inline style.
    expect(`${main.className} ${main.getAttribute('style') ?? ''}`).toContain(
      '--psalter-precent-inset',
    )
  })
})
