// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { TuneFitReportControl } from './TuneFitReportControl'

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

function openForm() {
  fireEvent.click(screen.getByRole('button', { name: /does not fit/i }))
}

describe('TuneFitReportControl', () => {
  it('offers the report as a small link', () => {
    render(
      <TuneFitReportControl
        psalmId={10}
        psalmVersionId={55}
        tuneId={100}
        tuneName="Ostend"
        psalmLabel="Psalm 10"
      />,
    )
    expect(screen.getByRole('button', { name: /does not fit/i })).toBeTruthy()
  })

  it('opens a short form with an optional note, and says the report will be passed to the webmaster', () => {
    render(
      <TuneFitReportControl
        psalmId={10}
        psalmVersionId={55}
        tuneId={100}
        tuneName="Ostend"
        psalmLabel="Psalm 10"
      />,
    )
    openForm()
    expect(screen.getByText(/does not fit Psalm 10/)).toBeTruthy()
    expect(screen.getByLabelText(/note/i)).toBeTruthy()
    expect(screen.getByText(/will be passed to the webmaster/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: /send report/i })).toBeTruthy()
  })

  it('posts the psalm, the version and the tune when the report is sent', async () => {
    render(
      <TuneFitReportControl
        psalmId={10}
        psalmVersionId={55}
        tuneId={100}
        tuneName="Ostend"
        psalmLabel="Psalm 10"
      />,
    )
    openForm()
    fireEvent.change(screen.getByLabelText(/note/i), {
      target: { value: 'It does not sing well for me' },
    })
    fireEvent.click(screen.getByRole('button', { name: /send report/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('/api/tune-fit-feedback')
    expect(init.method).toBe('POST')
    expect(JSON.parse(init.body)).toEqual({
      psalmId: 10,
      psalmVersionId: 55,
      tuneId: 100,
      note: 'It does not sing well for me',
      source: 'visitor',
    })
  })

  it('reports a precentor report as coming from a precentor', async () => {
    render(
      <TuneFitReportControl
        psalmId={10}
        tuneId={100}
        tuneName="Ostend"
        psalmLabel="Psalm 10"
        source="precentor"
      />,
    )
    openForm()
    fireEvent.click(screen.getByRole('button', { name: /send report/i }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    const body = JSON.parse(fetchMock.mock.calls[0][1].body)
    expect(body.source).toBe('precentor')
    expect(body.psalmVersionId).toBeNull()
  })

  it('says thank you once the report has been sent', async () => {
    render(
      <TuneFitReportControl
        psalmId={10}
        tuneId={100}
        tuneName="Ostend"
        psalmLabel="Psalm 10"
      />,
    )
    openForm()
    fireEvent.click(screen.getByRole('button', { name: /send report/i }))
    await waitFor(() => expect(screen.getByText(/thank you/i)).toBeTruthy())
  })

  it('says so when the report could not be sent', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 500, json: async () => ({}) })
    render(
      <TuneFitReportControl
        psalmId={10}
        tuneId={100}
        tuneName="Ostend"
        psalmLabel="Psalm 10"
      />,
    )
    openForm()
    fireEvent.click(screen.getByRole('button', { name: /send report/i }))
    await waitFor(() => expect(screen.getByRole('alert').textContent).toMatch(/could not send/i))
  })
})
