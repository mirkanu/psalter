// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, screen, waitFor } from '@testing-library/react'
import { CustomPlanTab } from './CustomPlanTab'

const { fetchMock } = vi.hoisted(() => ({ fetchMock: vi.fn() }))

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}))

/** The plan the endpoint answers with. */
const plan = {
  plan: { mode: 'stanzas', stanzasPerDay: 4, built: true, singlePsalmPerDay: true },
  ticks: [],
  days: [
    {
      index: 1,
      readingDayNumber: 1,
      stanzaCount: 2,
      groups: [
        {
          psalmId: 1,
          verseLabel: 'vv. 1-2',
          stanzaLabel: 'stanzas 1–2',
          href: '/psalms/1?stanzas=1,2',
          keys: ['7:1', '7:2'],
        },
      ],
      lastTickedAt: null,
    },
  ],
  daysPlanDays: 365,
  stanzasPlanDays: { 4: 511 },
  stanzasPlanDaysSingle: { 4: 568 },
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('CustomPlanTab', () => {
  it('says that it is fetching the plan', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => plan })
    render(<CustomPlanTab />)
    expect(screen.getByText(/Fetching your plan/)).toBeTruthy()
  })

  it('shows the plan once it has been fetched', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => plan })
    const { container } = render(<CustomPlanTab />)
    await waitFor(() => expect(container.textContent).toContain('Your custom version'))
    expect(container.querySelectorAll('[data-day-index]').length).toBe(1)
    expect(container.textContent).toContain('Psalm 1')
  })

  it('tells a reader who is not signed in to sign in', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 401, json: async () => ({}) })
    const { container } = render(<CustomPlanTab />)
    await waitFor(() => expect(container.textContent).toContain('Sign in to build your version'))
    const link = container.querySelector('a')
    expect(link?.getAttribute('href')).toContain('callbackUrl=')
    expect(decodeURIComponent(link?.getAttribute('href') ?? '')).toContain('/daily?tab=custom')
  })

  it('fetches the plan from the server', async () => {
    fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => plan })
    render(<CustomPlanTab />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalled())
    expect(fetchMock.mock.calls[0]![0]).toBe('/api/custom-plan/plan')
  })

  it('says so when the plan could not be fetched', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) })
    const { container } = render(<CustomPlanTab />)
    await waitFor(() => expect(container.textContent).toContain('could not be fetched'))
  })
})
