// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, fireEvent, waitFor } from '@testing-library/react'

const { prefetch, push } = vi.hoisted(() => ({ prefetch: vi.fn(), push: vi.fn() }))
vi.mock('next/navigation', () => ({
  useRouter: () => ({ push, refresh: vi.fn(), prefetch }),
}))

import { PsalmPickerModal } from './PsalmPickerModal'
import type { PsalmRow } from './PsalmListingGrid'

beforeEach(() => {
  localStorage.clear()
  prefetch.mockClear()
  push.mockClear()
})

afterEach(() => {
  cleanup()
})

const psalms: PsalmRow[] = [
  { id: 23, versionId: null, displayLabel: '23', slug: '23', firstLine: 'The Lord is my shepherd', meter: 'CM', kjvExcerpt: null },
]

describe('PsalmPickerModal — tap-imminent prefetch (issue #150)', () => {
  it('Mode C prefetches the tapped psalm route', async () => {
    render(
      <PsalmPickerModal open onClose={() => {}} psalms={psalms} />
    )
    const box = await waitFor(() => {
      const el = document.querySelector('[data-psalm-box]')
      expect(el).not.toBeNull()
      return el as HTMLElement
    })
    fireEvent.pointerDown(box)
    expect(prefetch).toHaveBeenCalledTimes(1)
    expect(prefetch.mock.calls[0][0]).toBe('/psalms/23')
  })

  it('Mode A prefetches nothing, because the selection does not navigate', async () => {
    const onAdd = vi.fn()
    render(
      <PsalmPickerModal open onClose={() => {}} psalms={psalms} onAdd={onAdd} />
    )
    const box = await waitFor(() => {
      const el = document.querySelector('[data-psalm-box]')
      expect(el).not.toBeNull()
      return el as HTMLElement
    })
    fireEvent.pointerDown(box)
    expect(prefetch).not.toHaveBeenCalled()
  })

  it('Mode B prefetches nothing, because the selection does not navigate', async () => {
    const onSelect = vi.fn()
    render(
      <PsalmPickerModal open onClose={() => {}} psalms={psalms} onSelect={onSelect} />
    )
    const box = await waitFor(() => {
      const el = document.querySelector('[data-psalm-box]')
      expect(el).not.toBeNull()
      return el as HTMLElement
    })
    fireEvent.pointerDown(box)
    expect(prefetch).not.toHaveBeenCalled()
  })
})
