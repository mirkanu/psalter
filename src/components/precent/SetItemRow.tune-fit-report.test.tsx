// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach, beforeEach } from 'vitest'
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
}))

// The row is a draggable list item; the drag machinery is not what this
// test is about.
vi.mock('@dnd-kit/sortable', () => ({
  useSortable: () => ({
    attributes: {},
    listeners: {},
    setNodeRef: () => {},
    setActivatorNodeRef: () => {},
    transform: null,
    transition: null,
    isDragging: false,
  }),
}))

import { SetItemRow } from './SetItemRow'
import type { SetItemView } from './SetItemsSortableList'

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

const item: SetItemView = {
  id: 7,
  setId: 3,
  psalmId: 10,
  tuneId: 100,
  psalmVersionId: 55,
  effectiveVersionId: 55,
  verseRange: '1-6',
  position: 1,
  psalm: { id: 10, bibleTitle: 'The Lord is my Shepherd' },
  tune: { id: 100, name: 'Ostend', meter: 'CM' },
}

function renderRow(overrides: Partial<SetItemView> = {}) {
  return render(
    <table>
      <tbody>
        <SetItemRow
          item={{ ...item, ...overrides }}
          index={0}
          setId={3}
          allPsalms={[]}
          psalmMeter="CM"
          recommendedTune={null}
          onDelete={() => {}}
          onTuneClick={() => {}}
          onPsalmClick={() => {}}
        />
      </tbody>
    </table>,
  )
}

describe('the precenting set — the tune-fit report control', () => {
  it('offers the report on the item row', () => {
    renderRow()
    expect(
      screen.getByRole('button', { name: /Report that Ostend does not fit/i }),
    ).toBeTruthy()
  })

  it('reports the psalm and the tune of that item', async () => {
    renderRow()
    fireEvent.click(screen.getByRole('button', { name: /Report that Ostend does not fit/i }))
    fireEvent.click(screen.getByRole('button', { name: /send report/i }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock.mock.calls[0][0]).toBe('/api/tune-fit-feedback')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({
      psalmId: 10,
      psalmVersionId: 55,
      tuneId: 100,
      source: 'precentor',
    })
  })

  it('offers no report on a row that has no tune yet', () => {
    renderRow({ tuneId: null, tune: null })
    expect(screen.queryByRole('button', { name: /does not fit/i })).toBeNull()
  })
})
