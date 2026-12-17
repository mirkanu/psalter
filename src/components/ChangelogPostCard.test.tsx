// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'

type MockSession = { data: { user: { id: string; role: string } } | null; isPending: boolean }

const { useSessionMock, refreshMock } = vi.hoisted(() => ({
  useSessionMock: vi.fn((): MockSession => ({ data: null, isPending: true })),
  refreshMock: vi.fn(),
}))
vi.mock('@/lib/auth-client', () => ({ authClient: { useSession: useSessionMock } }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: refreshMock }) }))

import { render, fireEvent, within, cleanup } from '@testing-library/react'
import { ChangelogPostCard } from './ChangelogPostCard'
import type { ChangelogPost } from '@/db/queries/changelog'

const POST: ChangelogPost = {
  id: 1,
  title: 'New tune list',
  body: 'Line one\nLine two',
  createdAt: new Date('2026-08-02T10:00:00.000Z'),
  category: 'major',
}

/** A Minor post: its description is folded away behind a "Show more". */
const MINOR_POST: ChangelogPost = {
  ...POST,
  id: 2,
  title: 'A small fix',
  body: 'The first paragraph.\n\nThe second paragraph.',
  category: 'minor',
}

const ADMIN_SESSION = { data: { user: { id: 'u1', role: 'admin' } }, isPending: false }
const USER_SESSION = { data: { user: { id: 'u2', role: 'user' } }, isPending: false }
const ANON_SESSION = { data: null, isPending: false }
const PENDING_SESSION = { data: null, isPending: true }

beforeEach(() => {
  useSessionMock.mockReturnValue(ANON_SESSION)
  refreshMock.mockClear()
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function stubFetch(status: number, body: unknown = { ok: true }) {
  const fetchMock = vi.fn(
    async (_url: string, _init?: RequestInit) => new Response(JSON.stringify(body), { status }),
  )
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('ChangelogPostCard', () => {
  it('renders the post title text', () => {
    const { container } = render(<ChangelogPostCard post={POST} />)
    expect(container.textContent).toContain('New tune list')
  })

  it('renders a <time> element with ISO dateTime and d MMMM yyyy text', () => {
    const { container } = render(<ChangelogPostCard post={POST} />)
    const time = container.querySelector('time')
    expect(time).not.toBeNull()
    expect(time?.getAttribute('dateTime')).toBe(POST.createdAt.toISOString())
    expect(time?.textContent).toBe('2 August 2026')
  })

  it('renders the body as Markdown, so the line breaks survive', () => {
    const { container } = render(<ChangelogPostCard post={POST} />)
    const body = container.querySelector('.changelog-markdown')
    expect(body).not.toBeNull()
    // The body is Markdown now, and a single newline is still a line break.
    expect(body?.querySelector('br')).not.toBeNull()
    expect(body?.textContent).toContain('Line one')
    expect(body?.textContent).toContain('Line two')
  })

  it('does not carry the border-l-primary accent stripe', () => {
    const { container } = render(<ChangelogPostCard post={POST} />)
    const card = container.querySelector('[data-changelog-post]')
    expect(card?.className ?? '').not.toContain('border-l-primary')
  })

  describe('a post marked Minor', () => {
    it('shows none of the description until the visitor opens it', () => {
      const { container } = render(<ChangelogPostCard post={MINOR_POST} />)
      // Not a teaser: none of the body is rendered at all.
      expect(container.querySelector('.changelog-markdown')).toBeNull()
      expect(container.textContent).not.toContain('The first paragraph.')
      expect(container.textContent).not.toContain('The second paragraph.')
      expect(container.querySelector('[data-changelog-show-more]')).not.toBeNull()
    })

    it('shows the whole description when the visitor opens it', () => {
      const { container } = render(<ChangelogPostCard post={MINOR_POST} />)
      fireEvent.click(container.querySelector('[data-changelog-show-more]')!)
      const body = container.querySelector('.changelog-markdown')
      expect(body?.textContent).toContain('The second paragraph.')
      expect(container.querySelector('[data-changelog-show-less]')).not.toBeNull()
    })

    it('folds the description away again', () => {
      const { container } = render(<ChangelogPostCard post={MINOR_POST} />)
      fireEvent.click(container.querySelector('[data-changelog-show-more]')!)
      fireEvent.click(container.querySelector('[data-changelog-show-less]')!)
      expect(container.querySelector('.changelog-markdown')).toBeNull()
      expect(container.textContent).not.toContain('The second paragraph.')
      expect(container.querySelector('[data-changelog-show-more]')).not.toBeNull()
    })

    it('shows none of a one-paragraph description either, and offers to open it', () => {
      const oneParagraph: ChangelogPost = {
        ...MINOR_POST,
        body: 'Only one paragraph here.',
      }
      const { container } = render(<ChangelogPostCard post={oneParagraph} />)
      expect(container.textContent).not.toContain('Only one paragraph here.')
      expect(container.querySelector('[data-changelog-show-more]')).not.toBeNull()
    })
  })

  describe('a post marked Major', () => {
    it('shows the whole description, with nothing to open', () => {
      const major: ChangelogPost = {
        ...POST,
        body: 'The first paragraph.\n\nThe second paragraph.',
      }
      const { container } = render(<ChangelogPostCard post={major} />)
      const body = container.querySelector('.changelog-markdown')
      expect(body?.textContent).toContain('The first paragraph.')
      expect(body?.textContent).toContain('The second paragraph.')
      expect(container.querySelector('[data-changelog-show-more]')).toBeNull()
    })
  })

  describe('Edit button visibility', () => {
    it('shows no Edit button while isPending is true', () => {
      useSessionMock.mockReturnValue(PENDING_SESSION)
      const { container } = render(<ChangelogPostCard post={POST} />)
      expect(container.querySelector('[data-changelog-post-edit-button]')).toBeNull()
    })

    it('shows no Edit button for an anonymous session', () => {
      useSessionMock.mockReturnValue(ANON_SESSION)
      const { container } = render(<ChangelogPostCard post={POST} />)
      expect(container.querySelector('[data-changelog-post-edit-button]')).toBeNull()
    })

    it("shows no Edit button for a session with role 'user'", () => {
      useSessionMock.mockReturnValue(USER_SESSION)
      const { container } = render(<ChangelogPostCard post={POST} />)
      expect(container.querySelector('[data-changelog-post-edit-button]')).toBeNull()
    })

    it("shows an Edit button for role 'admin'", () => {
      useSessionMock.mockReturnValue(ADMIN_SESSION)
      const { container } = render(<ChangelogPostCard post={POST} />)
      expect(container.querySelector('[data-changelog-post-edit-button]')).not.toBeNull()
    })
  })

  describe('editing', () => {
    it('clicking Edit swaps in a form pre-filled with the post title and body', () => {
      useSessionMock.mockReturnValue(ADMIN_SESSION)
      const { container } = render(<ChangelogPostCard post={POST} />)
      fireEvent.click(container.querySelector('[data-changelog-post-edit-button]')!)
      const titleInput = container.querySelector('input') as HTMLInputElement
      const bodyInput = container.querySelector('textarea') as HTMLTextAreaElement
      expect(titleInput.value).toBe('New tune list')
      expect(bodyInput.value).toBe('Line one\nLine two')
    })

    it('Cancel discards edits and returns to the read view without saving', () => {
      useSessionMock.mockReturnValue(ADMIN_SESSION)
      const fetchMock = stubFetch(200)
      const { container } = render(<ChangelogPostCard post={POST} />)
      fireEvent.click(container.querySelector('[data-changelog-post-edit-button]')!)
      fireEvent.change(container.querySelector('input')!, { target: { value: 'Changed title' } })
      const scope = within(container)
      fireEvent.click(scope.getByRole('button', { name: 'Cancel' }))
      expect(container.textContent).toContain('New tune list')
      expect(container.querySelector('form')).toBeNull()
      expect(fetchMock).not.toHaveBeenCalled()
    })

    it('Save changes PATCHes /api/changelog/{id} with { title, body, date, category } as JSON', async () => {
      useSessionMock.mockReturnValue(ADMIN_SESSION)
      const fetchMock = stubFetch(200)
      const { container } = render(<ChangelogPostCard post={POST} />)
      fireEvent.click(container.querySelector('[data-changelog-post-edit-button]')!)
      fireEvent.change(container.querySelector('input')!, { target: { value: 'Updated title' } })
      fireEvent.change(container.querySelector('textarea')!, { target: { value: 'Updated body' } })
      fireEvent.submit(container.querySelector('form')!)
      await vi.waitFor(() => expect(refreshMock).toHaveBeenCalledTimes(1))
      expect(fetchMock).toHaveBeenCalledWith('/api/changelog/1', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Updated title',
          body: 'Updated body',
          date: '2026-08-02',
          category: 'major',
        }),
      })
    })

    it('the edit form offers a preview of the body', () => {
      useSessionMock.mockReturnValue(ADMIN_SESSION)
      const { container } = render(<ChangelogPostCard post={POST} />)
      fireEvent.click(container.querySelector('[data-changelog-post-edit-button]')!)
      fireEvent.change(container.querySelector('textarea')!, { target: { value: '**bold**' } })
      fireEvent.click(container.querySelector('[data-changelog-preview-toggle]')!)
      expect(container.querySelector('[data-changelog-preview] strong')?.textContent).toBe('bold')
      expect(container.querySelector('textarea')).toBeNull()
    })

    it('the edit form offers the choice of mark', () => {
      useSessionMock.mockReturnValue(ADMIN_SESSION)
      const { container } = render(<ChangelogPostCard post={POST} />)
      fireEvent.click(container.querySelector('[data-changelog-post-edit-button]')!)
      expect(container.querySelector('[aria-label="Post type"]')).not.toBeNull()
    })

    it('the edit form holds the post\'s date, and sends the date it is given', async () => {
      useSessionMock.mockReturnValue(ADMIN_SESSION)
      const fetchMock = stubFetch(200)
      const { container } = render(<ChangelogPostCard post={POST} />)
      fireEvent.click(container.querySelector('[data-changelog-post-edit-button]')!)
      const dateInput = container.querySelector('input[type="date"]') as HTMLInputElement
      expect(dateInput.value).toBe('2026-08-02')
      fireEvent.change(dateInput, { target: { value: '2026-07-01' } })
      fireEvent.submit(container.querySelector('form')!)
      await vi.waitFor(() => expect(refreshMock).toHaveBeenCalledTimes(1))
      const init = fetchMock.mock.calls[0][1]
      const body = JSON.parse(String(init?.body))
      expect(body.date).toBe('2026-07-01')
    })

    it('on 200 returns to the read view and calls router.refresh() exactly once', async () => {
      useSessionMock.mockReturnValue(ADMIN_SESSION)
      stubFetch(200)
      const { container } = render(<ChangelogPostCard post={POST} />)
      fireEvent.click(container.querySelector('[data-changelog-post-edit-button]')!)
      fireEvent.submit(container.querySelector('form')!)
      await vi.waitFor(() => expect(refreshMock).toHaveBeenCalledTimes(1))
      expect(container.querySelector('form')).toBeNull()
    })

    it("on a non-ok response shows \"Couldn't save — please try again.\" and stays in edit mode", async () => {
      useSessionMock.mockReturnValue(ADMIN_SESSION)
      stubFetch(500)
      const { container } = render(<ChangelogPostCard post={POST} />)
      fireEvent.click(container.querySelector('[data-changelog-post-edit-button]')!)
      fireEvent.submit(container.querySelector('form')!)
      const scope = within(container)
      await scope.findByText("Couldn't save — please try again.")
      expect(refreshMock).not.toHaveBeenCalled()
      expect(container.querySelector('form')).not.toBeNull()
    })
  })
})
