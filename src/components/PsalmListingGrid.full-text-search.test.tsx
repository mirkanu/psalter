// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, fireEvent, screen, waitFor } from '@testing-library/react'
const { prefetch } = vi.hoisted(() => ({ prefetch: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch }),
}))
import { PsalmListingGrid, type PsalmRow } from './PsalmListingGrid'

const psalms: PsalmRow[] = [
  { id: 23, versionId: 3, displayLabel: '23', slug: '23', firstLine: 'The Lord is my shepherd', meter: 'CM', kjvExcerpt: null },
  { id: 136, versionId: 6, displayLabel: '136', slug: '136', firstLine: 'Give thanks to God', meter: '66 66 88', kjvExcerpt: null },
]

/** The fetch stub: records the calls and answers with the given results. */
let fetchCalls: string[] = []
let serverResults: unknown[] = []

function stubFetch() {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    fetchCalls.push(url)
    return {
      ok: true,
      json: async () => ({ results: serverResults }),
    } as unknown as Response
  }))
}

beforeEach(() => {
  localStorage.clear()
  prefetch.mockClear()
  fetchCalls = []
  serverResults = []
  stubFetch()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

function typeQuery(text: string) {
  const input = screen.getByLabelText('Search psalms')
  fireEvent.change(input, { target: { value: text } })
}

describe('PsalmListingGrid — the keyword search reaches the whole psalm text (#154)', () => {
  it('asks the server for the full-text matches, and shows them', async () => {
    serverResults = [
      {
        type: 'psalm',
        id: 136,
        versionId: 6,
        slug: '136',
        snippet: '…Give thanks to God, for he is kind…',
      },
    ]

    const { container } = render(<PsalmListingGrid psalms={psalms} />)
    typeQuery('kind')

    await waitFor(() => {
      expect(fetchCalls.length).toBe(1)
    })
    expect(fetchCalls[0]).toContain('/api/search?q=kind')
    expect(fetchCalls[0]).toContain('scope=psalms')

    // The psalm is listed, with the server's snippet.
    await waitFor(() => {
      expect(container.textContent).toContain('Give thanks to God, for he is kind')
    })
  })

  it('shows the local matches while the server is still answering', async () => {
    // The request never resolves: the local match must be on screen anyway.
    vi.stubGlobal('fetch', vi.fn(() => new Promise(() => {})))

    const { container } = render(<PsalmListingGrid psalms={psalms} />)
    typeQuery('shepherd')

    await waitFor(() => {
      expect(container.textContent).toContain('The Lord is my shepherd')
    })
  })

  it('does not ask the server for a number', async () => {
    render(<PsalmListingGrid psalms={psalms} />)
    typeQuery('23')
    await new Promise((r) => setTimeout(r, 400))
    expect(fetchCalls.length).toBe(0)
  })

  it('does not ask the server for a single character', async () => {
    render(<PsalmListingGrid psalms={psalms} />)
    typeQuery('k')
    await new Promise((r) => setTimeout(r, 400))
    expect(fetchCalls.length).toBe(0)
  })

  it('lets a stale answer not replace the current results', async () => {
    const resolvers: Array<(v: unknown) => void> = []
    vi.stubGlobal('fetch', vi.fn(() => new Promise((resolve) => {
      resolvers.push(resolve as (v: unknown) => void)
    })))

    const { container } = render(<PsalmListingGrid psalms={psalms} />)
    typeQuery('kind')
    await waitFor(() => expect(resolvers.length).toBe(1))

    typeQuery('shepherd')
    await waitFor(() => expect(resolvers.length).toBe(2))

    // The current query's answer lands first.
    resolvers[1]({
      ok: true,
      json: async () => ({ results: [{ type: 'psalm', id: 136, versionId: 6, snippet: 'current-hit' }] }),
    })
    await waitFor(() => {
      expect(container.textContent).toContain('current-hit')
    })

    // The stale answer for the OLD query arrives afterwards and must be
    // ignored — it belongs to a query the visitor has moved on from.
    resolvers[0]({
      ok: true,
      json: async () => ({ results: [{ type: 'psalm', id: 136, versionId: 6, snippet: 'stale-hit' }] }),
    })
    await new Promise((r) => setTimeout(r, 50))
    expect(container.textContent).not.toContain('stale-hit')
    expect(container.textContent).toContain('current-hit')
  })
})
