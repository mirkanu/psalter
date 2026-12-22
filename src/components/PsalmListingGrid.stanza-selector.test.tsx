// @vitest-environment jsdom
// The psalm listing and the Stanza Selector.
//
// Three behaviour contracts:
//   1. A tap on a psalm tile opens the selector for that psalm rather than
//      the psalm itself.
//   2. A visitor who has chosen to skip the selector gets the psalm
//      directly.
//   3. Nothing is fetched on load: the stanza data is warmed on the pointer
//      signal, alongside the psalm's route payload.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, fireEvent, screen } from '@testing-library/react'

const { prefetch, fetchMock } = vi.hoisted(() => ({
  prefetch: vi.fn(),
  fetchMock: vi.fn<(input: string, init?: unknown) => Promise<{ ok: boolean; json: () => Promise<unknown> }>>(
    async () => ({ ok: true, json: async () => ({ stanzas: [] }) }),
  ),
}))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), prefetch }),
}))

import { PsalmListingGrid, type PsalmRow } from './PsalmListingGrid'
import { STANZA_SELECTOR_SKIP_KEY } from '@/lib/stanza-selector-preference'

const psalms: PsalmRow[] = [
  { id: 23, versionId: 3, displayLabel: '23', slug: '23', firstLine: 'The Lord is my shepherd', meter: 'CM', kjvExcerpt: null },
]

beforeEach(() => {
  localStorage.clear()
  prefetch.mockClear()
  fetchMock.mockClear()
  globalThis.fetch = fetchMock as unknown as typeof fetch
})

afterEach(() => {
  cleanup()
})

describe('the psalm listing — the Stanza Selector', () => {
  it('opens the selector for a tapped psalm rather than the psalm', () => {
    const openFor = vi.fn<(p: { id: number; slug: string }) => void>()
    const { container } = render(
      <PsalmListingGrid psalms={psalms} onSelectWithStanzas={openFor} />,
    )
    const tile = container.querySelector('[data-psalm-box]') as HTMLAnchorElement
    expect(tile).not.toBeNull()
    fireEvent.click(tile)
    expect(openFor).toHaveBeenCalledTimes(1)
    expect(openFor.mock.calls[0]?.[0]).toMatchObject({ id: 23, slug: '23' })
  })

  it('leaves a modified click to the browser', () => {
    const openFor = vi.fn()
    const { container } = render(
      <PsalmListingGrid psalms={psalms} onSelectWithStanzas={openFor} />,
    )
    const tile = container.querySelector('[data-psalm-box]') as HTMLAnchorElement
    fireEvent.click(tile, { metaKey: true })
    expect(openFor).not.toHaveBeenCalled()
  })

  it('opens the psalm directly when the visitor has chosen to skip the selector', () => {
    localStorage.setItem(STANZA_SELECTOR_SKIP_KEY, 'true')
    const openFor = vi.fn()
    const { container } = render(
      <PsalmListingGrid psalms={psalms} onSelectWithStanzas={openFor} />,
    )
    const tile = container.querySelector('[data-psalm-box]') as HTMLAnchorElement
    fireEvent.click(tile)
    expect(openFor).not.toHaveBeenCalled()
  })

  it('fetches no stanza data on load', () => {
    render(<PsalmListingGrid psalms={psalms} onSelectWithStanzas={vi.fn()} />)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('warms the stanza data on the pointer signal', () => {
    const { container } = render(
      <PsalmListingGrid psalms={psalms} onSelectWithStanzas={vi.fn()} />,
    )
    const tile = container.querySelector('[data-psalm-box]') as HTMLAnchorElement
    fireEvent.pointerDown(tile)
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/psalms/23/stanzas?version=3')
  })
})
