// @vitest-environment jsdom
// The stanza selection in the sing view.
//
// Three behaviour contracts:
//   1. A selection narrows what the sing view shows — only the selected
//      stanzas reach the renderer — and with no selection every stanza does.
//   2. The top bar's selection label reads "all vv." when nothing is
//      selected, and names the verses when something is.
//   3. A precenting set item's stored verse range selects the stanzas it
//      covers, which is what makes the precenting range functional.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor, screen, fireEvent } from '@testing-library/react'
import { SingingView } from '@/components/singing/SingingView'
import type { StructuredLyrics } from '@/lib/lyrics-structured'

let searchParams = new URLSearchParams()

// A stable router, so a test can read what the view asked the address to
// become.
const router = {
  push: vi.fn(),
  refresh: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
}

vi.mock('next/navigation', () => ({
  useRouter: () => router,
  usePathname: () => '/psalms/1',
  useSearchParams: () => searchParams,
}))

// The notation renderer is mocked so the props it is handed can be read from
// the DOM — it renders heavy children (abcjs, scanned pages) that have
// nothing to do with this contract.
vi.mock('@/components/notation/NotationRendererClient', () => ({
  NotationRendererClient: (props: Record<string, unknown>) =>
    React.createElement('div', {
      'data-testid': 'mock-notation-renderer',
      'data-stanza-count': String(
        ((props.lyricsStructured as StructuredLyrics | null) ?? []).length,
      ),
      'data-stanza-indices': (
        ((props.lyricsStructured as StructuredLyrics | null) ?? [])
          .map((s) => s.index)
          .join(',')
      ),
    }),
}))

// The top bar is mocked so its selection label can be read from the DOM, and
// so its selection label can be tapped to open the selector.
vi.mock('@/components/singing/PsalmTopBarClient', () => ({
  PsalmTopBarClient: (props: {
    stanzaSelectionLabel?: string | null
    onOpenStanzaSelector?: () => void
  }) =>
    React.createElement('div', {
      'data-testid': 'mock-top-bar',
      'data-selection-label': props.stanzaSelectionLabel ?? '',
    },
    React.createElement('button', {
      'data-testid': 'open-stanza-selector',
      onClick: () => props.onOpenStanzaSelector?.(),
    }, 'open')),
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
vi.mock('@/lib/chrome-hidden-store', () => ({ setChromeHidden: vi.fn() }))

/** Psalm 1's six stanzas, as the live row has them. */
function psalmOneLyrics(): StructuredLyrics {
  return [
    { index: 0, lines: [{ text: 'a', bibleVerseRef: 1 }, { text: 'b' }, { text: 'c' }, { text: 'd' }] },
    { index: 1, lines: [{ text: 'e' }, { text: 'f', bibleVerseRef: 2 }, { text: 'g' }, { text: 'h' }] },
    { index: 2, lines: [{ text: 'i', bibleVerseRef: 3 }, { text: 'j' }, { text: 'k' }, { text: 'l' }] },
    { index: 3, lines: [{ text: 'm' }, { text: 'n', bibleVerseRef: 4 }, { text: 'o' }, { text: 'p' }] },
    { index: 4, lines: [{ text: 'q', bibleVerseRef: 5 }, { text: 'r' }, { text: 's' }, { text: 't' }] },
    { index: 5, lines: [{ text: 'u', bibleVerseRef: 6 }, { text: 'v' }, { text: 'w' }, { text: 'x' }] },
  ]
}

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
  lyrics: 'That man hath perfect blessedness,',
  lyricsStructured: psalmOneLyrics(),
  psalmListRows: [],
  studyHref: '/psalms/1/study',
} as unknown as React.ComponentProps<typeof SingingView>

beforeEach(() => {
  window.localStorage.clear()
  searchParams = new URLSearchParams()
  router.replace.mockClear()
})

afterEach(() => {
  cleanup()
})

describe('the sing view — the stanza selection', () => {
  it('shows every stanza when nothing is selected', async () => {
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const renderer = container.querySelector('[data-testid="mock-notation-renderer"]')
      expect(renderer?.getAttribute('data-stanza-count')).toBe('6')
    })
  })

  it('shows only the selected stanzas', async () => {
    searchParams = new URLSearchParams('stanzas=2,5')
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const renderer = container.querySelector('[data-testid="mock-notation-renderer"]')
      expect(renderer?.getAttribute('data-stanza-count')).toBe('2')
      // The stanzas keep their own index, so the numbering the visitor sees
      // in the selector stays the numbering of the whole psalm.
      expect(renderer?.getAttribute('data-stanza-indices')).toBe('1,4')
    })
  })

  it('selects the stanzas a verse range in the address covers', async () => {
    // The daily reading plan opens a psalm on the verses of that day, by
    // carrying the range in the address.
    searchParams = new URLSearchParams('verses=1-2')
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const renderer = container.querySelector('[data-testid="mock-notation-renderer"]')
      // Psalm 1: verse 1 runs into the second stanza, which also carries
      // verse 2 — so verses 1-2 are the first two stanzas.
      expect(renderer?.getAttribute('data-stanza-count')).toBe('2')
      expect(renderer?.getAttribute('data-stanza-indices')).toBe('0,1')
    })
  })

  it('names the verses a range in the address covers', async () => {
    searchParams = new URLSearchParams('verses=1-2')
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const bar = container.querySelector('[data-testid="mock-top-bar"]')
      expect(bar?.getAttribute('data-selection-label')).toBe('vv. 1-2')
    })
  })

  it('lets an explicit selection outrank a range in the address', async () => {
    searchParams = new URLSearchParams('verses=1-2&stanzas=5')
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const renderer = container.querySelector('[data-testid="mock-notation-renderer"]')
      expect(renderer?.getAttribute('data-stanza-count')).toBe('1')
      expect(renderer?.getAttribute('data-stanza-indices')).toBe('4')
    })
  })

  it('keeps a range that resolves to nothing visible', async () => {
    searchParams = new URLSearchParams('verses=40-50')
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const bar = container.querySelector('[data-testid="mock-top-bar"]')
      expect(bar?.getAttribute('data-selection-label')).toBe('vv.40-50')
      const renderer = container.querySelector('[data-testid="mock-notation-renderer"]')
      expect(renderer?.getAttribute('data-stanza-count')).toBe('6')
    })
  })

  it('drops the range from the address when the visitor chooses', async () => {
    searchParams = new URLSearchParams('verses=1-2')
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      expect(container.querySelector('[data-testid="mock-top-bar"]')).toBeTruthy()
    })
    // The visitor opens the selector and chooses: their choice replaces the
    // day's range rather than sitting beside it.
    fireEvent.click(screen.getByTestId('open-stanza-selector'))
    const choose = await screen.findByRole('button', { name: /Sing 2 verses/i })
    fireEvent.click(choose)
    await waitFor(() => {
      expect(router.replace).toHaveBeenCalled()
      const url = router.replace.mock.calls[0]![0] as string
      expect(url).toContain('stanzas=')
      expect(url).not.toContain('verses=')
    })
  })

  it('reads "all vv." when nothing is selected', async () => {
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const bar = container.querySelector('[data-testid="mock-top-bar"]')
      expect(bar?.getAttribute('data-selection-label')).toBe('all vv.')
    })
  })

  it('names the verses the selected stanzas carry', async () => {
    searchParams = new URLSearchParams('stanzas=2,5')
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const bar = container.querySelector('[data-testid="mock-top-bar"]')
      expect(bar?.getAttribute('data-selection-label')).toBe('vv. 1-5')
    })
  })

  it('makes a precenting set item\'s verse range select stanzas', async () => {
    const { container } = render(
      <SingingView {...baseProps} precentingVerseRange="1-3" />,
    )
    await waitFor(() => {
      const renderer = container.querySelector('[data-testid="mock-notation-renderer"]')
      // Verses 1-3 run through stanzas 1-4.
      expect(renderer?.getAttribute('data-stanza-count')).toBe('4')
      const bar = container.querySelector('[data-testid="mock-top-bar"]')
      expect(bar?.getAttribute('data-selection-label')).toBe('vv. 1-4')
    })
  })

  it('opens the selector from the top bar, showing the current selection', async () => {
    searchParams = new URLSearchParams('stanzas=2,5')
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      expect(
        container.querySelector('[data-testid="open-stanza-selector"]'),
      ).not.toBeNull()
    })
    fireEvent.click(container.querySelector('[data-testid="open-stanza-selector"]')!)

    // The selector names the psalm and shows the stanzas in force as
    // selected.
    await waitFor(() => {
      expect(screen.getByText(/Select verses for Psalm 1/i)).toBeTruthy()
    })
    // Psalm 1's stanzas are 1a / 1b-2 / 3a / 3b-4 / 5 / 6; the selection is
    // the second and the fifth.
    expect(screen.getByRole('button', { name: '1b-2' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: '1a' }).getAttribute('aria-pressed')).toBe('false')
  })

  it('shows every stanza for a precenting set item with no range', async () => {
    const { container } = render(<SingingView {...baseProps} />)
    await waitFor(() => {
      const renderer = container.querySelector('[data-testid="mock-notation-renderer"]')
      expect(renderer?.getAttribute('data-stanza-count')).toBe('6')
      const bar = container.querySelector('[data-testid="mock-top-bar"]')
      expect(bar?.getAttribute('data-selection-label')).toBe('all vv.')
    })
  })
})
