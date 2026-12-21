// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('@/components/PsalmPickerModal', () => ({
  PsalmPickerModal: () => null,
}))

import { PsalmsByTuneSection, mergeAlsoPsalms } from './PsalmsByTuneSection'

afterEach(() => {
  cleanup()
})

const recommendedPsalms = [
  { id: 10, bibleTitle: 'The Lord is my Shepherd', firstLine: 'The Lord is my Shepherd', slug: '10' },
]

function renderSection(usage: { serviceCount: number; setCount: number } | null) {
  return render(
    <PsalmsByTuneSection
      recommendedPsalms={recommendedPsalms}
      otherPsalms={[]}
      psalmsForMeter={[]}
      allPsalmRows={[]}
      tuneId={100}
      meter="CM"
      usage={usage}
    />,
  )
}

describe('the tune page — the usage figures', () => {
  it('says how many recorded services sang the tune', () => {
    renderSection({ serviceCount: 3, setCount: 0 })
    expect(screen.getByText(/used in 3 recorded services/i)).toBeTruthy()
  })

  it('says how many precenting sets chose the tune', () => {
    renderSection({ serviceCount: 0, setCount: 1 })
    expect(screen.getByText(/chosen in 1 precenting set/i)).toBeTruthy()
  })

  it('says plainly that nothing has sung the tune', () => {
    renderSection({ serviceCount: 0, setCount: 0 })
    expect(screen.getByText(/no recorded service has sung this tune/i)).toBeTruthy()
  })

  it('shows both figures when there are both', () => {
    renderSection({ serviceCount: 2, setCount: 4 })
    const text = screen.getByText(/used in 2 recorded services/i).textContent ?? ''
    expect(text).toMatch(/chosen in 4 precenting sets/i)
  })

  it('shows nothing about usage when the page has no figures', () => {
    renderSection(null)
    expect(screen.queryByText(/no recorded service has sung this tune/i)).toBeNull()
  })
})

describe('the tune page — the psalm lists', () => {
  function renderLists(overrides: Partial<React.ComponentProps<typeof PsalmsByTuneSection>> = {}) {
    return render(
      <PsalmsByTuneSection
        recommendedPsalms={[
          { id: 10, bibleTitle: 'The Lord is my Shepherd', firstLine: 'The Lord is my Shepherd', slug: '10' },
        ]}
        otherPsalms={[
          { id: 23, bibleTitle: 'A Psalm', firstLine: 'A psalm line', slug: '23' },
        ]}
        historicalPsalms={[
          { id: 45, bibleTitle: 'A Psalm', firstLine: 'A psalm line', slug: '45' },
        ]}
        psalmsForMeter={[]}
        allPsalmRows={[]}
        tuneId={100}
        meter="CM"
        {...overrides}
      />,
    )
  }

  it('carries one list, headed "Also historically used with"', () => {
    renderLists()
    expect(screen.getByText('Also historically used with')).toBeTruthy()
    expect(screen.queryByText('Also used with')).toBeNull()
    expect(screen.queryByText('Other psalms using this tune')).toBeNull()
    expect(screen.queryByText('Psalms using this tune')).toBeNull()
  })

  it('lists the backup psalms and the historical psalms together', () => {
    renderLists()
    expect(screen.getByLabelText('Psalm 23')).toBeTruthy()
    expect(screen.getByLabelText('Psalm 45')).toBeTruthy()
  })

  it('lists a psalm that is in both once', () => {
    renderLists({
      otherPsalms: [{ id: 45, bibleTitle: 'A Psalm', firstLine: 'A psalm line', slug: '45' }],
      historicalPsalms: [{ id: 45, bibleTitle: 'A Psalm', firstLine: 'A psalm line', slug: '45' }],
    })
    expect(screen.getAllByLabelText('Psalm 45')).toHaveLength(1)
  })

  it('shows no list at all when the tune has neither', () => {
    renderLists({ otherPsalms: [], historicalPsalms: [] })
    expect(screen.queryByText('Also historically used with')).toBeNull()
  })
})

describe('mergeAlsoPsalms', () => {
  it('puts the historical psalms first and the backup links after them', () => {
    const merged = mergeAlsoPsalms(
      [{ id: 23, bibleTitle: null, firstLine: null, displayLabel: '23' }],
      [{ id: 45, bibleTitle: null, firstLine: null, displayLabel: '45' }],
    )
    expect(merged.map((p) => p.id)).toEqual([45, 23])
  })

  it('lists a psalm that is in both groups once', () => {
    const merged = mergeAlsoPsalms(
      [{ id: 45, bibleTitle: null, firstLine: null, displayLabel: '45a' }],
      [{ id: 45, bibleTitle: null, firstLine: null, displayLabel: '45a' }],
    )
    expect(merged).toHaveLength(1)
  })

  it('keeps the two versions of a multi-version psalm apart', () => {
    const merged = mergeAlsoPsalms(
      [{ id: 45, bibleTitle: null, firstLine: null, displayLabel: '45b' }],
      [{ id: 45, bibleTitle: null, firstLine: null, displayLabel: '45a' }],
    )
    expect(merged).toHaveLength(2)
  })
})
