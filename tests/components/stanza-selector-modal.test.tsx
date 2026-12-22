// @vitest-environment jsdom
// The Stanza Selector.
//
// Four behaviour contracts:
//   1. It names the psalm it is choosing stanzas for, and each box is
//      labelled with the verse range that stanza carries.
//   2. The typed verse range shows which stanzas it resolves to, and says so
//      when the range names no verse in the psalm or is not a range at all.
//   3. A vertical drag over the box list selects nothing — the list still
//      scrolls.
//   4. The skip-in-future preference persists, and can be undone from the
//      selector.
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

describe('the Stanza Selector', () => {
  it('names the psalm it is choosing stanzas for', () => {
    renderModal()
    expect(screen.getByText(/Select Stanzas for Psalm 1/i)).toBeTruthy()
  })

  it('labels every box with the verse range that stanza carries', () => {
    renderModal()
    for (const label of labels) {
      expect(screen.getByRole('button', { name: label.label })).toBeTruthy()
    }
  })

  it('shows which stanzas a typed range resolves to', () => {
    renderModal()
    fireEvent.change(screen.getByLabelText(/Verse range/i), { target: { value: '1-3' } })
    expect(screen.getByText(/Selects 4 stanzas/i)).toBeTruthy()
  })

  it('offers All when a selection is in force, and the whole psalm when none is', () => {
    renderModal()
    // With nothing selected, the one action is to sing the whole psalm.
    expect(screen.getByRole('button', { name: /Sing all stanzas/i })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'All stanzas' })).toBeNull()

    // With a selection, the way back to the whole psalm is offered too.
    fireEvent.click(screen.getByRole('button', { name: 'v. 1a' }))
    expect(screen.getByRole('button', { name: 'All stanzas' })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Sing 1 stanza/i })).toBeTruthy()
  })

  it('offers the resolved range as a selection', () => {
    renderModal()
    fireEvent.change(screen.getByLabelText(/Verse range/i), { target: { value: '1-3' } })

    // The stanzas the range covers are marked, and the visitor can choose
    // them.
    expect(screen.getByRole('button', { name: 'v. 1a' }).getAttribute('data-stanza-resolved')).toBe('')
    expect(screen.getByRole('button', { name: 'v. 6' }).getAttribute('data-stanza-resolved')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: /Choose these stanzas/i }))
    expect(screen.getByRole('button', { name: 'v. 1a' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByRole('button', { name: 'v. 6' }).getAttribute('aria-pressed')).toBe('false')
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

  it('selects nothing when a vertical drag crosses the boxes', async () => {
    renderModal()
    const boxes = screen.getByRole('button', { name: 'v. 1a' })

    fireEvent.touchStart(boxes, { touches: [{ clientX: 10, clientY: 100 }] })
    // The touch has drifted before the long press fires, so it is a scroll.
    fireEvent.touchMove(boxes, { touches: [{ clientX: 10, clientY: 260 }] })
    fireEvent.touchEnd(boxes, { changedTouches: [{ clientX: 10, clientY: 260 }] })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'v. 1a' }).getAttribute('aria-pressed')).toBe('false')
    })
  })

  it('selects a run when a long press is followed by a drag across the boxes', async () => {
    renderModal()
    const first = screen.getByRole('button', { name: 'v. 1a' })
    const third = screen.getByRole('button', { name: 'v. 3a' })

    // The finger goes down on the first box and stays there: the long press
    // arms the range gesture.
    fireEvent.touchStart(first, { touches: [{ clientX: 10, clientY: 100 }] })
    await waitFor(() => {
      expect(screen.getByText(/Drag across the stanzas/i)).toBeTruthy()
    })

    // The finger moves to the third box.
    fireEvent.touchMove(third, { touches: [{ clientX: 10, clientY: 300 }] })
    fireEvent.touchEnd(third, { changedTouches: [{ clientX: 10, clientY: 300 }] })

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'v. 3a' }).getAttribute('aria-pressed')).toBe('true')
    })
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
