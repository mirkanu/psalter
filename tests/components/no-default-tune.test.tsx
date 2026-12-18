// @vitest-environment jsdom
// #137 — a psalm with no default tune.
//
// Three behaviour contracts:
//   1. The sing view opens the tune picker by itself for a psalm with no
//      default tune, and the picker carries the explanation.
//   2. It does not open in Lyrics Only, and it does not open for a psalm
//      that HAS a tune.
//   3. The notation renderer's notice names what is missing: "No default
//      tune" for a psalm with no tune, "Meter shape unknown" for a tune that
//      exists but has no meter recorded.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor } from '@testing-library/react'
import { SingingView } from '@/components/singing/SingingView'
import { NotationRenderer } from '@/components/notation/NotationRenderer'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  usePathname: () => '/psalms/6b',
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('@/components/notation/NotationRendererClient', () => ({
  NotationRendererClient: (_props: Record<string, unknown>) => React.createElement('div', { 'data-testid': 'mock-notation-renderer' }),
}))
vi.mock('@/components/singing/PsalmTopBarClient', () => ({ PsalmTopBarClient: () => null }))
vi.mock('@/components/singing/GlassBottomBar', () => ({ GlassBottomBar: () => null }))
vi.mock('@/components/singing/PlayMiniBarClient', () => ({ PlayMiniBarClient: () => null }))
vi.mock('@/components/singing/GearPopoverClient', () => ({ GearPopoverClient: () => null }))
vi.mock('@/components/singing/OnboardingTourClient', () => ({ OnboardingTourClient: () => null }))
vi.mock('@/components/PsalmPickerModalClient', () => ({ PsalmPickerModalClient: () => null }))
vi.mock('@/components/notation/FullscreenOverlay', () => ({ FullscreenOverlay: () => null }))

// The picker is mocked so its `open` and `explanation` props can be read
// from the DOM — the real dialog is a heavy Base UI popup.
vi.mock('@/components/tune-picker/TunePickerDialog', () => ({
  TunePickerDialog: (props: { open?: boolean; explanation?: string }) => React.createElement('div', {
    'data-testid': 'mock-tune-picker',
    'data-open': props.open ? 'true' : 'false',
    'data-explanation': props.explanation ?? '',
  }),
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
vi.mock('@/lib/chrome-hidden-store', () => ({ setChromeHidden: vi.fn() }))

if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = (query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })
}

if (typeof window !== 'undefined' && !window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

const testPrimaryTune = {
  id: 1,
  name: 'Crimond',
  slug: 'crimond',
  tuneMeter: 'CM',
  abcNotation: 'X:1\nT:Crimond\nM:4/4\nL:1/4\nK:G\nC2 E2 4G2|]',
  abcSatb: null,
  scoreJpgUrl: null,
  solfegeJpgUrl: null,
  soundcloudUrl: null,
  youtubeUrl: null,
  doubleLength: false,
  meterVariant: [],
  solfegeOcrText: null,
  phraseShapeOverride: null,
  melismaPositions: null,
  staffPages: ['crimond-page-1.jpg'],
  solfegePages: [],
  melismaStatus: 'approved',
} as unknown as React.ComponentProps<typeof SingingView>['primaryTune']

const baseProps: React.ComponentProps<typeof SingingView> = {
  psalm: {
    id: 6,
    psalmNumber: 6,
    versionId: 2,
    versionLabel: 'b',
    displayLabel: '6b',
    slug: '6b',
    bibleTitle: null,
    subtitle: null,
    lyrics: 'In thy great indignation',
    lyricsStructured: null,
    tuneMeter: 'CM',
    stanzaMeter: 'CM',
  } as unknown as React.ComponentProps<typeof SingingView>['psalm'],
  currentSlug: '6b',
  prevSlug: '5',
  nextSlug: '7',
  primaryTune: null,
  alternateTunes: [],
  editoriallyLinkedTuneIds: [],
  meter: 'CM',
  stanzaMeter: 'CM',
  lyrics: 'In thy great indignation',
  lyricsStructured: null,
  psalmListRows: [],
  studyHref: '/psalms/6b/study',
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
})

describe('SingingView — a psalm with no default tune (#137)', () => {
  it('opens the tune picker by itself, with the explanation', async () => {
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const picker = container.querySelector('[data-testid="mock-tune-picker"]')
      expect(picker?.getAttribute('data-open')).toBe('true')
    })
    const picker = container.querySelector('[data-testid="mock-tune-picker"]')!
    expect(picker.getAttribute('data-explanation')).toContain('no default tune')
  })

  it('does not open the picker for a psalm that HAS a tune', async () => {
    const { container } = render(<SingingView {...baseProps} primaryTune={testPrimaryTune} />)
    await waitFor(() => {
      const picker = container.querySelector('[data-testid="mock-tune-picker"]')
      expect(picker?.getAttribute('data-open')).toBe('false')
    })
    const picker = container.querySelector('[data-testid="mock-tune-picker"]')!
    expect(picker.getAttribute('data-explanation')).toBe('')
  })

  it('does not open the picker when the visitor prefers Lyrics Only', async () => {
    window.localStorage.setItem('psalter-score-mode', 'lyrics')
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const picker = container.querySelector('[data-testid="mock-tune-picker"]')
      expect(picker).not.toBeNull()
    })
    const picker = container.querySelector('[data-testid="mock-tune-picker"]')!
    expect(picker.getAttribute('data-open')).toBe('false')
  })
})

describe('NotationRenderer — the notice names what is missing (#137)', () => {
  const base = {
    showLyrics: true,
    lyrics: 'In thy great indignation',
    lyricsStructured: null,
    stanzaMeter: 'CM',
    // This fixture stands for a tune with no meter recorded — the whole
    // point of these tests. The component's prop is `tuneMeter`; the
    // fixture used to carry a `meter` key the component never read, which
    // left `tuneMeter` unset by accident rather than on purpose (issue #63).
    tuneMeter: null,
    abc: '',
    staffJpgUrl: null,
    solfegeJpgUrl: null,
    soundcloudUrl: null,
    youtubeUrl: null,
      // Props NotationRenderer gained after these fixtures were written
    // (issue #63): the score scan, and whether the tune is a double length.
    scoreJpgUrl: null,
    doubleLength: false,
} as const

  it('says "No default tune" when there is no tune at all', () => {
    const { container } = render(
      <NotationRenderer {...base} viewMode="staff" tuneName="" />,
    )
    const banner = container.querySelector('[data-no-default-tune-banner]')
    expect(banner).not.toBeNull()
    expect(banner!.textContent).toContain('No default tune')
    expect(banner!.textContent).not.toContain('Meter shape unknown')
  })

  it('keeps "Meter shape unknown" for a tune that exists but has no meter', () => {
    const { container } = render(
      <NotationRenderer {...base} viewMode="staff" tuneName="Lennox" tuneMeter={null} />,
    )
    const banner = container.querySelector('[data-meter-shape-unknown-banner]')
    expect(banner).not.toBeNull()
    expect(banner!.textContent).toContain('Meter shape unknown')
    expect(container.querySelector('[data-no-default-tune-banner]')).toBeNull()
  })
})
