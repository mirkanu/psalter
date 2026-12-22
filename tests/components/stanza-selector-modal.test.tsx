// @vitest-environment jsdom
// The verse selector.
//
// Behaviour contracts:
//   1. It names the psalm it is choosing verses for, and each box is
//      labelled with the verse range it carries — without a `v.` prefix,
//      because the heading above the grid already says "Verses".
//   2. The typed verse range shows which stanzas it resolves to, and says so
//      when the range names no verse in the psalm or is not a range at all.
//      A list of ranges — "1-3, 5" — is understood, and the dash and the
//      comma are offered as buttons because a numeric keypad has neither.
//   3. A swipe selects the whole run between the first box and the last one
//      swiped; a plain vertical swipe selects nothing.
//   4. The skip-in-future preference persists, and can be undone from the
//      selector.
//   5. The grid shows placeholder boxes while the verses are loading.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import React from 'react'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { StanzaSelectorModal } from '@/components/singing/StanzaSelectorModal'
import { deriveStanzaLabels } from '@/lib/stanza-verse-labels'
import { STANZA_SELECTOR_SKIP_KEY } from '@/lib/stanza-selector-preference'
import type { StructuredLyrics } from '@/lib/lyrics-structured'

vi.mock('@/hooks/useSwipeToDismiss', () => ({ useSwipeToDismiss: () => ({ ref: { current: null } }) }))

/** Psalm 1's six stanzas, as the live row has them. */
const psalmOne: StructuredLyrics = [
  { index: 0, lines: [{ text: 'a', bibleVerseRef: 1 }, { text: 'b' }, { text: 'c' }, { text: 'd' }] },
  { index: 1, lines: [{ text: 'e' }, { text: 'f', bibleVerseRef: 2 }, { text: 'g' }, { text: 'h' }] },
  { index: 2, lines: [{ text: 'i', bibleVerseRef: 3 }, { text: 'j' }, { text: 'k' }, { text: 'l' }] },
  { index: 3, lines: [{ text: 'm' }, { text: 'n', bibleVerseRef: 4 }, { text: 'o' }, { text: 'p' }] },
  { index: 4, lines: [{ text: 'q', bibleVerseRef: 5 }, { text: 'r' }, { text: 's' }, { text: 't' }] },
  { index: 5, lines: [{ text: 'u', bibleVerseRef: 6 }, { text: 'v' }, { text: 'w' }, { text: 'x' }] },
]

const labels = deriveStanzaLabels(psalmOne)

function renderModal(overrides: Partial<Parameters<typeof StanzaSelectorModal>[0]> = {}) {
  const onConfirm = vi.fn()
  const result = render(
    <StanzaSelectorModal
      open
      onClose={() => {}}
      psalmLabel="Psalm 1"
      labels={labels}
      selection={[]}
      onConfirm={onConfirm}
      {...overrides}
    />,
  )
  return { ...result, onConfirm }
}

beforeEach(() => {
  window.localStorage.clear()
})

afterEach(() => {
  cleanup()
})

describe('the verse selector', () => {
  it('names the psalm it is choosing verses for', () => {
    renderModal()
    expect(screen.getByText(/Select verses for Psalm 1/i)).toBeTruthy()
  })

  it('labels every box with the verse range it carries, without a prefix', () => {
    renderModal()
    // Psalm 1's six stanzas: v. 1a, vv. 1b-2, v. 3a, vv. 3b-4, v. 5, v. 6.
    for (const range of ['1a', '1b-2', '3a', '3b-4', '5', '6']) {
      expect(screen.getByRole('button', { name: range })).toBeTruthy()
    }
    expect(screen.queryByRole('button', { name: 'v. 1a' })).toBeNull()
  })

  it('calls the grid "Verses"', () => {
    renderModal()
    expect(screen.getByText('Verses')).toBeTruthy()
    expect(screen.queryByText('Stanzas')).toBeNull()
  })

  it('always explains the hold-and-swipe gesture', () => {
    renderModal()
    expect(screen.getByText(/Hold and swipe to select a range/i)).toBeTruthy()
  })

  it('shows which stanzas a typed range resolves to', () => {
    renderModal()
    fireEvent.change(screen.getByLabelText(/Verse range/i), { target: { value: '1-3' } })
    expect(screen.getByText(/Selects 4 verses/i)).toBeTruthy()
  })

  it('offers the resolved range as a selection', () => {
    const { onConfirm } = renderModal()
    fireEvent.change(screen.getByLabelText(/Verse range/i), { target: { value: '1-3' } })

    // The stanzas the range covers are marked, and the visitor can choose
    // them.
    expect(screen.getByRole('button', { name: '1a' }).getAttribute('data-verse-resolved')).toBe('')
    expect(screen.getByRole('button', { name: '6' }).getAttribute('data-verse-resolved')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Choose these verses/i }))

    // Choosing the range is choosing the verses: the selection is applied
    // and the selector closes, which opens the psalm.
    expect(onConfirm).toHaveBeenCalledWith([1, 2, 3, 4])
  })

  it('understands a list of ranges', () => {
    renderModal()
    fireEvent.change(screen.getByLabelText(/Verse range/i), { target: { value: '1,5' } })
    // Verse 1 is carried by stanzas 1 and 2, verse 5 by stanza 5.
    expect(screen.getByText(/Selects 3 verses/i)).toBeTruthy()
  })

  it('offers the dash and the comma, which a numeric keypad has neither of', () => {
    renderModal()
    const field = screen.getByLabelText(/Verse range/i) as HTMLInputElement

    fireEvent.click(screen.getByRole('button', { name: /Insert a dash/i }))
    fireEvent.click(screen.getByRole('button', { name: /Insert a comma/i }))
    expect(field.value).toBe('-,')
  })

  it('keeps the keyboard open when the dash and the comma are tapped', () => {
    renderModal()

    // A tap on a button blurs the field, and a blurred field loses the
    // keyboard — on iOS, the visitor's digits have nowhere to go. The
    // buttons prevent the default focus change.
    const dash = screen.getByRole('button', { name: /Insert a dash/i })
    const comma = screen.getByRole('button', { name: /Insert a comma/i })
    expect(fireEvent.mouseDown(dash)).toBe(false)
    expect(fireEvent.mouseDown(comma)).toBe(false)
  })

  it('says so when a range names no verse in the psalm', () => {
    renderModal()
    fireEvent.change(screen.getByLabelText(/Verse range/i), { target: { value: '40-50' } })
    expect(screen.getByText(/no verses 40–50/i)).toBeTruthy()
  })

  it('says so when the text is not a range', () => {
    renderModal()
    fireEvent.change(screen.getByLabelText(/Verse range/i), { target: { value: 'abc' } })
    expect(screen.getByText(/not a verse range/i)).toBeTruthy()
  })

  it('selects nothing when a vertical swipe crosses the boxes', async () => {
    renderModal()
    const boxes = screen.getByRole('button', { name: '1a' })
    fireEvent.touchStart(boxes, { touches: [{ clientX: 10, clientY: 100 }] })
    // The touch has drifted before the long press fires, so it is a scroll.
    fireEvent.touchMove(boxes, { touches: [{ clientX: 10, clientY: 260 }] })
    fireEvent.touchEnd(boxes, { changedTouches: [{ clientX: 10, clientY: 260 }] })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '1a' }).getAttribute('aria-pressed')).toBe('false')
    })
  })

  it('selects the whole run between the first box and the last one swiped', async () => {
    renderModal()
    const first = screen.getByRole('button', { name: '1a' })
    const third = screen.getByRole('button', { name: '3a' })

    // The finger goes down on the first box and stays there: the long press
    // arms the range gesture.
    fireEvent.touchStart(first, { touches: [{ clientX: 10, clientY: 100 }] })
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '1a' }).getAttribute('aria-pressed')).toBe('true')
    })

    // The finger moves to the third box. The box between them is selected
    // too — a swipe means the whole run.
    fireEvent.touchMove(third, { touches: [{ clientX: 10, clientY: 300 }] })
    fireEvent.touchEnd(third, { changedTouches: [{ clientX: 10, clientY: 300 }] })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '1b-2' }).getAttribute('aria-pressed')).toBe('true')
      expect(screen.getByRole('button', { name: '3a' }).getAttribute('aria-pressed')).toBe('true')
    })
  })

  it('shows placeholder boxes while the verses are loading', () => {
    renderModal({ loading: true })
    expect(document.querySelectorAll('[data-verse-skeleton]').length).toBeGreaterThan(0)
    expect(screen.queryByRole('button', { name: '1a' })).toBeNull()
  })

  it('persists the skip-in-future preference', async () => {
    renderModal()
    const checkbox = screen.getByRole('checkbox')
    fireEvent.click(checkbox)
    await waitFor(() => {
      expect(window.localStorage.getItem(STANZA_SELECTOR_SKIP_KEY)).toBe('true')
    })
  })

  it('can undo the skip-in-future preference from the selector', async () => {
    window.localStorage.setItem(STANZA_SELECTOR_SKIP_KEY, 'true')
    renderModal()
    const checkbox = screen.getByRole('checkbox')
    await waitFor(() => {
      expect(checkbox.getAttribute('data-checked')).not.toBeNull()
    })
    fireEvent.click(checkbox)
    await waitFor(() => {
      expect(window.localStorage.getItem(STANZA_SELECTOR_SKIP_KEY)).toBe('false')
    })
  })
})
