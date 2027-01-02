// @vitest-environment jsdom
//
// Issue #337 — the reader's own things in the Gear menu.
//
// Three things are checked here:
//
//   1. The nav order: "My Psalter" comes before "Log Out" (#337).
//   2. The "Your own tune" question: dismissing it counts as being asked,
//      so it does not come back at the next psalm.
//   3. The Gear menu for a visitor who is not signed in: the rows are there,
//      and clicking one says that an account is what it takes.
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, cleanup, screen, waitFor } from '@testing-library/react'
import { act } from 'react'

// ─── The nav order ──────────────────────────────────────────────────────────

const siteHeaderMock = vi.hoisted(() => ({
  pathname: '/psalms',
  session: { user: { id: 'u1', name: 'A Reader' } } as { user: { id: string } } | null,
}))

vi.mock('next/navigation', () => ({
  usePathname: () => siteHeaderMock.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}))

vi.mock('next-themes', () => ({
  useTheme: () => ({ theme: 'light', setTheme: vi.fn() }),
}))

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    useSession: () => ({ data: siteHeaderMock.session, isPending: false }),
    signOut: vi.fn(async () => undefined),
  },
  useSession: () => ({ data: siteHeaderMock.session, isPending: false }),
}))

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => {
    // eslint-disable-next-line @next/next/no-img-element
    const { src, alt, width, height, priority, ...rest } = props
    void src
    void alt
    void width
    void height
    void priority
    return <img alt={String(alt ?? '')} {...rest} />
  },
}))

afterEach(() => {
  cleanup()
})

describe('SiteHeader — the nav order (#337)', () => {
  it('puts "My Psalter" before "Log Out" for a signed-in reader', async () => {
    const { SiteHeader } = await import('@/components/SiteHeader')
    render(<SiteHeader />)

    const myPsalter = await screen.findByRole('link', { name: 'My Psalter' })
    const logOut = await screen.findByRole('button', { name: 'Log Out' })

    // Both are in the document; the order is what matters. The comparison
    // is on the DOM position, which is the order a reader sees them in.
    const position = (el: Element) => {
      const all = Array.from(document.querySelectorAll('a, button'))
      return all.indexOf(el)
    }
    expect(position(myPsalter)).toBeGreaterThanOrEqual(0)
    expect(position(myPsalter)).toBeLessThan(position(logOut))
  })
})

// ─── The "Your own tune" question ───────────────────────────────────────────

vi.mock('@/components/reader/ReaderOpenWithTuneDialog', async () => {
  const actual = await vi.importActual<
    typeof import('@/components/reader/ReaderOpenWithTuneDialog')
  >('@/components/reader/ReaderOpenWithTuneDialog')
  return actual
})

describe('ReaderOpenWithTuneDialog — dismissal counts as being asked (#337)', () => {
  it('records a dismissal when the question is closed without an answer', async () => {
    const { ReaderOpenWithTuneDialog } = await import(
      '@/components/reader/ReaderOpenWithTuneDialog'
    )
    const onDismiss = vi.fn()
    const onOpenChange = vi.fn()
    const onAnswer = vi.fn(async () => undefined)

    render(
      <ReaderOpenWithTuneDialog
        open
        onOpenChange={onOpenChange}
        tuneName="Crimond"
        onAnswer={onAnswer}
        onDismiss={onDismiss}
      />,
    )

    const close = await screen.findByRole('button', { name: 'Close' })
    await act(async () => {
      close.click()
    })

    await waitFor(() => expect(onDismiss).toHaveBeenCalledTimes(1))
    expect(onAnswer).not.toHaveBeenCalled()
  })

  it('records the answer, and not a dismissal, when a button is pressed', async () => {
    const { ReaderOpenWithTuneDialog } = await import(
      '@/components/reader/ReaderOpenWithTuneDialog'
    )
    const onDismiss = vi.fn()
    const onOpenChange = vi.fn()
    const onAnswer = vi.fn(async () => undefined)

    render(
      <ReaderOpenWithTuneDialog
        open
        onOpenChange={onOpenChange}
        tuneName="Crimond"
        onAnswer={onAnswer}
        onDismiss={onDismiss}
      />,
    )

    const answer = await screen.findByRole('button', { name: 'Always use my own tunes' })
    await act(async () => {
      answer.click()
    })

    await waitFor(() => expect(onAnswer).toHaveBeenCalledWith(true))
    expect(onDismiss).not.toHaveBeenCalled()
  })

  it('names the tune the reader keeps', async () => {
    const { ReaderOpenWithTuneDialog } = await import(
      '@/components/reader/ReaderOpenWithTuneDialog'
    )
    render(
      <ReaderOpenWithTuneDialog
        open
        onOpenChange={vi.fn()}
        tuneName="Crimond"
        onAnswer={vi.fn(async () => undefined)}
      />,
    )

    expect((await screen.findByText('Crimond')).textContent).toBe('Crimond')
  })
})

// ─── The Gear menu for a visitor who is not signed in ───────────────────────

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
  signedIn: false,
  state: null as null | Record<string, unknown>,
  loading: false,
  ownTuneIdOnLoad: null as number | null,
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

describe('ReaderGearSection — a visitor who is not signed in (#337)', () => {
  beforeEach(() => {
    libraryMock.sessionChecked = true
    libraryMock.signedIn = false
    libraryMock.state = null
    libraryMock.ownTuneIdOnLoad = null
  })

  it('shows the reader rows to a visitor who is not signed in', async () => {
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    render(
      <ReaderGearSection
        psalmLabel="Psalm 23"
        activeTuneId={30}
        activeTuneName="Crimond"
        canPairTune
      />,
    )

    expect(await screen.findByText('Add to favourites')).toBeTruthy()
    expect(screen.getByText('Add a note')).toBeTruthy()
    expect(screen.getByText('Open psalms with my own tune')).toBeTruthy()
  })

  it('draws nothing until the session has been answered', async () => {
    libraryMock.sessionChecked = false
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    const { container } = render(<ReaderGearSection />)

    expect(container.textContent).toBe('')
  })

  it('asks a visitor who is not signed in to sign in when a row is pressed', async () => {
    const { ReaderGearSection } = await import('@/components/reader/ReaderGearSection')
    const onCloseMenu = vi.fn()

    render(
      <ReaderGearSection
        psalmLabel="Psalm 23"
        activeTuneId={30}
        activeTuneName="Crimond"
        canPairTune
        onCloseMenu={onCloseMenu}
      />,
    )

    const heart = await screen.findByRole('button', { name: /favourites/ })
    await act(async () => {
      heart.click()
    })

    await waitFor(() =>
      expect(signInStoreMock.open).toHaveBeenCalledTimes(1),
    )
    expect(onCloseMenu).toHaveBeenCalled()
    // Nothing was saved: the visitor has no library to save into.
    expect(libraryMock.setPsalmFavourite).not.toHaveBeenCalled()
  })
})

// ─── The sign-in prompt ─────────────────────────────────────────────────────

describe('ReaderSignInPrompt — what it offers (#337)', () => {
  it('offers sign in and create account, and comes back to the page', async () => {
    const { ReaderSignInPrompt } = await import('@/components/reader/ReaderSignInPrompt')
    render(<ReaderSignInPrompt open onOpenChange={vi.fn()} />)

    const signIn = await screen.findByRole('link', { name: 'Sign in' })
    const create = await screen.findByRole('link', { name: 'Create an account' })

    expect(signIn.getAttribute('href')).toContain('/login?callbackUrl=')
    expect(create.getAttribute('href')).toContain('/signup?callbackUrl=')
  })
})
