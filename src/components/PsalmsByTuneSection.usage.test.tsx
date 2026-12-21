// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn() }),
}))

vi.mock('@/components/PsalmPickerModal', () => ({
  PsalmPickerModal: () => null,
}))

import { PsalmsByTuneSection } from './PsalmsByTuneSection'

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
        psalmsForMeter={[]}
        allPsalmRows={[]}
        tuneId={100}
        meter="CM"
        {...overrides}
      />,
    )
  }

  it('names the backup psalms "Also used with"', () => {
    renderLists()
    expect(screen.getByText('Also used with')).toBeTruthy()
    expect(screen.queryByText('Other psalms using this tune')).toBeNull()
  })

  it('lists the psalm versions the tune was historically sung to', () => {
    renderLists({
      historicalPsalms: [
        { id: 45, bibleTitle: 'A Psalm', firstLine: 'A psalm line', slug: '45' },
      ],
    })
    expect(screen.getByText('Also historically used with')).toBeTruthy()
    expect(screen.getByLabelText('Psalm 45')).toBeTruthy()
  })

  it('shows no historical list when the tune has none', () => {
    renderLists()
    expect(screen.queryByText('Also historically used with')).toBeNull()
  })
})
