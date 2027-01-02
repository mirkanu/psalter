// @vitest-environment jsdom
//
// Issue #339 — the reader's own marks.
//
// Three things are checked here:
//
//   1. The ⚙ menu's tune rows: what they say, what "Change tune" opens,
//      and what "Make active" and "Unset" do.
//   2. The psalm listing: the heart, the note and the tune on the psalms
//      the reader has marked, and the three options in Advanced Filters.
//   3. The endpoint the browser asks for those marks: 401 to a visitor,
//      the reader's own three lists to a reader.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, screen, waitFor, fireEvent } from '@testing-library/react'
import { act } from 'react'

// ─── The ⚙ menu's tune rows ──────────────────────────────────────────────────

const signInStoreMock = vi.hoisted(() => ({
  open: vi.fn(),
  close: vi.fn(),
}))

vi.mock('@/lib/reader-signin-store', () => ({
  openReaderSignInPrompt: signInStoreMock.open,
  closeReaderSignInPrompt: signInStoreMock.close,
  useReaderSignInPromptOpen: () => false,
}))

const libraryMock = vi.hoisted(() => ({
  sessionChecked: true,
  signedIn: true,
  state: null as null | Record<string, unknown>,
  loading: false,
  ownTuneOnLoad: null as { psalmVersionId: number; tuneId: number } | null,
  setPsalmFavourite: vi.fn(async () => undefined),
  setTuneFavourite: vi.fn(async () => undefined),
  setPsalmNote: vi.fn(async () => undefined),
  setTuneNote: vi.fn(async () => undefined),
  setOwnTune: vi.fn(async () => undefined),
  setSettings: vi.fn(async () => undefined),
}))

vi.mock('@/components/reader/ReaderLibraryProvider', () => ({
  useReaderLibraryContext: () => libraryMock,
}))

/**
 * The library's state for a reader who keeps a tune of their own.
 *
 * @param {object} over what to change
 * @returns the state
 */
function libraryState(over: Record<string, unknown> = {}) {
  return {
    psalmVersionId: 7,
    tuneId: null,
    psalmFavourite: false,
    tuneFavourite: false,
    psalmNote: null,
    tuneNote: null,
    ownTuneId: 30,
    ownTuneName: 'Crimond',
    settings: { preferOwnTune: false, seenTuneChangeHint: false, seenOpenModal: false },
    ...over,
  }
}

beforeEach(() => {
  libraryMock.sessionChecked = true
  libraryMock.signedIn = true
  libraryMock.state = null
  libraryMock.ownTuneOnLoad = null
  libraryMock.setOwnTune.mockClear()
  signInStoreMock.open.mockClear()
})

afterEach(() => {
  cleanup()
})

describe('ReaderGearSection — the tune rows (#339)', () => {
  it('reads "Change tune" when the reader keeps no tune of their own', async () => {
    libraryMock.state = libraryState({ ownTuneId: null, ownTuneName: null })
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    render(<ReaderGearSection psalmLabel="Psalm 23" activeTuneId={12} canPairTune />)

    expect(await screen.findByText('Change tune')).toBeTruthy()
    expect(screen.queryByText(/Keep .* as your tune/)).toBeNull()
    expect(screen.queryByText('Your tune is set')).toBeNull()
  })

  it('opens the tune picker when "Change tune" is pressed', async () => {
    libraryMock.state = libraryState({ ownTuneId: null, ownTuneName: null })
    const onRequestTunePicker = vi.fn()
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    render(
      <ReaderGearSection
        psalmLabel="Psalm 23"
        activeTuneId={12}
        canPairTune
        onRequestTunePicker={onRequestTunePicker}
      />,
    )

    const change = await screen.findByRole('button', { name: 'Change tune' })
    await act(async () => {
      change.click()
    })
    expect(onRequestTunePicker).toHaveBeenCalledTimes(1)
  })

  it('names the tune the reader keeps', async () => {
    libraryMock.state = libraryState()
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    render(<ReaderGearSection psalmLabel="Psalm 23" activeTuneId={12} canPairTune />)

    expect(await screen.findByText('Your tune: Crimond')).toBeTruthy()
    expect(screen.queryByText('Your tune is set')).toBeNull()
  })

  it('offers "Make active" when the reader\'s own tune is not the one in play', async () => {
    libraryMock.state = libraryState()
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    render(<ReaderGearSection psalmLabel="Psalm 23" activeTuneId={12} canPairTune />)

    expect(await screen.findByRole('button', { name: 'Make active' })).toBeTruthy()
  })

  it('does not offer "Make active" when the reader\'s own tune is the one in play', async () => {
    libraryMock.state = libraryState()
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    render(<ReaderGearSection psalmLabel="Psalm 23" activeTuneId={30} canPairTune />)

    await screen.findByText('Your tune: Crimond')
    expect(screen.queryByRole('button', { name: 'Make active' })).toBeNull()
  })

  it('makes the reader\'s own tune the one in play', async () => {
    libraryMock.state = libraryState()
    const onMakeTuneActive = vi.fn()
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    render(
      <ReaderGearSection
        psalmLabel="Psalm 23"
        activeTuneId={12}
        canPairTune
        onMakeTuneActive={onMakeTuneActive}
      />,
    )

    const activate = await screen.findByRole('button', { name: 'Make active' })
    await act(async () => {
      activate.click()
    })
    await waitFor(() => expect(onMakeTuneActive).toHaveBeenCalledWith(30))
    // The pairing is kept: this is the tune the reader keeps.
    expect(libraryMock.setOwnTune).not.toHaveBeenCalled()
  })

  it('reads "Unset", and it clears the pairing', async () => {
    libraryMock.state = libraryState()
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    render(<ReaderGearSection psalmLabel="Psalm 23" activeTuneId={12} canPairTune />)

    const unset = await screen.findByRole('button', { name: 'Unset' })
    expect(screen.queryByText('Remove your tune')).toBeNull()
    await act(async () => {
      unset.click()
    })
    await waitFor(() => expect(libraryMock.setOwnTune).toHaveBeenCalledWith(null))
  })

  it('asks a visitor who is not signed in to sign in', async () => {
    libraryMock.signedIn = false
    libraryMock.state = null
    const onRequestTunePicker = vi.fn()
    const onCloseMenu = vi.fn()
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    render(
      <ReaderGearSection
        psalmLabel="Psalm 23"
        activeTuneId={12}
        canPairTune
        onRequestTunePicker={onRequestTunePicker}
        onCloseMenu={onCloseMenu}
      />,
    )

    const change = await screen.findByRole('button', { name: 'Change tune' })
    await act(async () => {
      change.click()
    })
    await waitFor(() => expect(signInStoreMock.open).toHaveBeenCalledTimes(1))
    expect(onRequestTunePicker).not.toHaveBeenCalled()
  })
})

// ─── The marks on the psalm listing ──────────────────────────────────────────

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}))

const listingPsalms = [
  { id: 6, versionId: 1, displayLabel: '6', slug: '6', firstLine: null, meter: 'CM', kjvExcerpt: null },
  { id: 23, versionId: 2, displayLabel: '23', slug: '23', firstLine: null, meter: 'CM', kjvExcerpt: null },
  { id: 119, versionId: 3, displayLabel: '119', slug: '119', firstLine: null, meter: 'CM', kjvExcerpt: null },
]

describe('PsalmListingGrid — the reader\'s marks (#339)', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('draws the heart, the note and the tune on the psalms the reader has marked', async () => {
    const { PsalmListingGrid } = await import('@/components/PsalmListingGrid')
    const { container } = render(
      <PsalmListingGrid
        psalms={listingPsalms}
        readerMarks={{ favourites: [1], notes: [2], ownTunes: [3] }}
      />,
    )

    await waitFor(() => {
      expect(container.querySelector('[aria-label="You marked this psalm as a favourite"]')).toBeTruthy()
    })
    expect(container.querySelector('[aria-label="You have a note on this psalm"]')).toBeTruthy()
    expect(container.querySelector('[aria-label="You keep a tune of your own for this psalm"]')).toBeTruthy()
    // One of each: a psalm the reader has marked nothing about carries none.
    expect(container.querySelectorAll('[aria-label="You marked this psalm as a favourite"]').length).toBe(1)
  })

  it('draws nothing when the reader has marked nothing', async () => {
    const { PsalmListingGrid } = await import('@/components/PsalmListingGrid')
    const { container } = render(
      <PsalmListingGrid psalms={listingPsalms} readerMarks={{ favourites: [], notes: [], ownTunes: [] }} />,
    )

    await waitFor(() => expect(container.querySelectorAll('[data-psalm-box]').length).toBe(3))
    expect(container.querySelector('[aria-label="You marked this psalm as a favourite"]')).toBeNull()
  })

  it('offers the three marks in Advanced Filters', async () => {
    const { PsalmListingGrid } = await import('@/components/PsalmListingGrid')
    render(
      <PsalmListingGrid
        psalms={listingPsalms}
        readerMarks={{ favourites: [1], notes: [2], ownTunes: [3] }}
      />,
    )

    const advanced = await screen.findByRole('button', { name: /Advanced Filters/ })
    await act(async () => {
      advanced.click()
    })

    expect((await screen.findAllByLabelText('Show favourites')).length).toBeGreaterThan(0)
    expect(screen.getAllByLabelText('Show notes').length).toBeGreaterThan(0)
    expect(screen.getAllByLabelText('Show my tunes').length).toBeGreaterThan(0)
  })

  it('turns a kind of mark off in Advanced Filters', async () => {
    const { PsalmListingGrid } = await import('@/components/PsalmListingGrid')
    const { container } = render(
      <PsalmListingGrid
        psalms={listingPsalms}
        readerMarks={{ favourites: [1], notes: [2], ownTunes: [3] }}
      />,
    )

    const advanced = await screen.findByRole('button', { name: /Advanced Filters/ })
    await act(async () => {
      advanced.click()
    })
    const notes = (await screen.findAllByLabelText('Show notes'))[0]
    await act(async () => {
      fireEvent.click(notes)
    })

    await waitFor(() => {
      expect(container.querySelector('[aria-label="You have a note on this psalm"]')).toBeNull()
    })
    // The other two are untouched.
    expect(container.querySelector('[aria-label="You marked this psalm as a favourite"]')).toBeTruthy()
    expect(container.querySelector('[aria-label="You keep a tune of your own for this psalm"]')).toBeTruthy()
  })
})

// ─── The endpoint ────────────────────────────────────────────────────────────

const fetchReaderMarksMock = vi.hoisted(() => vi.fn(async () => ({ favourites: [], notes: [], ownTunes: [] })))
const sessionMock = vi.hoisted(() => ({
  session: { user: { id: 'reader-1', role: 'user' } } as { user: { id: string } } | null,
}))

vi.mock('@/db', () => ({ db: { execute: vi.fn(async () => undefined) } }))
vi.mock('@/lib/reader-library-schema', () => ({
  ensureReaderLibraryTables: vi.fn(async () => undefined),
}))
vi.mock('@/db/queries/reader-library', () => ({
  fetchReaderMarks: fetchReaderMarksMock,
}))
vi.mock('@/lib/precent-auth', () => ({
  getSessionOr401: vi.fn(async () =>
    sessionMock.session
      ? { session: sessionMock.session, res: null }
      : { session: null, res: new Response('unauthorised', { status: 401 }) },
  ),
}))

describe('GET /api/reader/marks (#339)', () => {
  beforeEach(() => {
    sessionMock.session = { user: { id: 'reader-1', role: 'user' } }
    fetchReaderMarksMock.mockClear()
    fetchReaderMarksMock.mockResolvedValue({
      favourites: [1, 2],
      notes: [2],
      ownTunes: [3],
    })
  })

  it('answers the reader\'s own three lists', async () => {
    const { GET } = await import('@/app/api/reader/marks/route')
    const res = await GET()
    expect(res.status).toBe(200)
    const body = await res.json()
    expect(body).toEqual({ favourites: [1, 2], notes: [2], ownTunes: [3] })
    expect(res.headers.get('Cache-Control')).toBe('private, no-store')
  })

  it('answers 401 to a visitor who is not signed in', async () => {
    sessionMock.session = null
    const { GET } = await import('@/app/api/reader/marks/route')
    const res = await GET()
    expect(res.status).toBe(401)
    expect(fetchReaderMarksMock).not.toHaveBeenCalled()
  })
})
