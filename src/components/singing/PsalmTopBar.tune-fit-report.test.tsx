// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
}))

import { PsalmTopBar } from './PsalmTopBar'

const fetchMock = vi.fn()

beforeEach(() => {
  fetchMock.mockReset()
  fetchMock.mockResolvedValue({ ok: true, status: 200, json: async () => ({ ok: true }) })
  vi.stubGlobal('fetch', fetchMock)
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

/** The psalm page's own top bar, with the recommended tune in it. */
function renderTopBar(overrides: Partial<Parameters<typeof PsalmTopBar>[0]> = {}) {
  return render(
    <PsalmTopBar
      prev="/psalms/9"
      next="/psalms/11"
      currentSlug="10"
      psalmId={10}
      tuneName="Ostend"
      tuneId={100}
      psalmVersionId={55}
      showTuneFitReport
      onOpenPsalmSelector={() => {}}
      onOpenTuneSwitcher={() => {}}
      {...overrides}
    />,
  )
}

describe('the psalm page — the tune-fit report control', () => {
  it('offers the report beside the tune', () => {
    renderTopBar()
    expect(
      screen.getByRole('button', { name: /Report that Ostend does not fit Psalm 10/i }),
    ).toBeTruthy()
  })

  it('posts the psalm, the version and the tune when the report is sent', async () => {
    renderTopBar()
    fireEvent.click(
      screen.getByRole('button', { name: /Report that Ostend does not fit Psalm 10/i }),
    )
    fireEvent.click(screen.getByRole('button', { name: /send report/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock.mock.calls[0][0]).toBe('/api/tune-fit-feedback')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      psalmId: 10,
      psalmVersionId: 55,
      tuneId: 100,
      source: 'visitor',
    })
  })

  it('offers no report when there is no tune to report about', () => {
    renderTopBar({ tuneId: null, tuneName: null })
    expect(screen.queryByRole('button', { name: /does not fit/i })).toBeNull()
  })

  it('offers no report when the page does not ask for one', () => {
    renderTopBar({ showTuneFitReport: false })
    expect(screen.queryByRole('button', { name: /does not fit/i })).toBeNull()
  })
})
