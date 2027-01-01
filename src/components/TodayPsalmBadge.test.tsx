// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { TodayPsalmBadge } from './TodayPsalmBadge'
import type { DailyReadingWithPsalm } from '@/db/queries/daily'

afterEach(() => {
  cleanup()
})

const reading = {
  psalmId: 92,
  startingVerse: 9,
  endingVerse: 15,
  psalm: { id: 92 },
} as unknown as DailyReadingWithPsalm

describe('TodayPsalmBadge (quick task 260821-p2y)', () => {
  it('still offers the custom version when there is no psalm for today', () => {
    const { container } = render(<TodayPsalmBadge reading={null} />)
    expect(container.textContent).toContain('Custom version')
    expect(container.querySelector('a[href="/daily?tab=custom"]')).not.toBeNull()
    // ...and no psalm for today.
    expect(container.textContent).not.toContain("Today's Psalm")
  })

  it('offers the custom version beside the psalm for today', () => {
    const { container } = render(<TodayPsalmBadge reading={reading} />)
    expect(container.querySelector('a[href="/daily?tab=custom"]')).not.toBeNull()
    expect(container.querySelector('a[href="/psalms/92?verses=9-15"]')).not.toBeNull()
  })

  it('renders the formatted psalm reference as a link to /psalms/{id}', () => {
    const { container } = render(<TodayPsalmBadge reading={reading} />)
    expect(container.textContent).toContain('Psalm 92:9-15')
    const anchor = container.querySelector('a')
    expect(anchor).not.toBeNull()
    // The link carries the day's verses, so the psalm opens on them.
    expect(anchor?.getAttribute('href')).toBe('/psalms/92?verses=9-15')
  })

  it('opens the psalm whole when the day has no range', () => {
    const { container } = render(
      <TodayPsalmBadge
        reading={
          {
            psalmId: 92,
            startingVerse: null,
            endingVerse: null,
            psalm: { id: 92 },
          } as unknown as DailyReadingWithPsalm
        }
      />,
    )
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/psalms/92')
  })

  it('matches the ExploreHighlights pill font size (text-xs) and border chrome', () => {
    const { container } = render(<TodayPsalmBadge reading={reading} />)
    const anchor = container.querySelector('a')
    expect(anchor?.className).toContain('text-xs')
    expect(anchor?.className).toContain('rounded-md')
    expect(anchor?.className).toContain('border')
  })
})
