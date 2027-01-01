// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { DailyPlanTabs } from './DailyPlanTabs'

/** Which tab's panel is the one on show. */
function shownPanel(container: HTMLElement): string {
  const panels = Array.from(container.querySelectorAll('[data-slot="tabs-content"]'))
  const shown = panels.find((p) => !p.hasAttribute('hidden'))
  return shown?.textContent?.trim() ?? ''
}

beforeEach(() => {
  window.localStorage.clear()
  window.history.replaceState(null, '', '/daily')
})

afterEach(() => {
  cleanup()
})

describe('DailyPlanTabs', () => {
  it('opens on the standard tab the first time', () => {
    const { container } = render(
      <DailyPlanTabs days={<p>the calendar</p>} custom={<p>your version</p>} />,
    )
    expect(shownPanel(container)).toBe('the calendar')
  })

  it('opens on the tab the reader last used', () => {
    window.localStorage.setItem('psalter.daily.tab', 'custom')
    const { container } = render(
      <DailyPlanTabs days={<p>the calendar</p>} custom={<p>your version</p>} />,
    )
    expect(shownPanel(container)).toBe('your version')
  })

  it('opens on the tab the URL names', () => {
    window.history.replaceState(null, '', '/daily?tab=custom')
    const { container } = render(
      <DailyPlanTabs days={<p>the calendar</p>} custom={<p>your version</p>} />,
    )
    expect(shownPanel(container)).toBe('your version')
  })

  it('falls back to the standard tab for an unknown value', () => {
    window.history.replaceState(null, '', '/daily?tab=nonsense')
    window.localStorage.setItem('psalter.daily.tab', 'nonsense')
    const { container } = render(
      <DailyPlanTabs days={<p>the calendar</p>} custom={<p>your version</p>} />,
    )
    expect(shownPanel(container)).toBe('the calendar')
  })

  it('offers both tabs', () => {
    const { container } = render(
      <DailyPlanTabs days={<p>the calendar</p>} custom={<p>your version</p>} />,
    )
    const triggers = Array.from(container.querySelectorAll('[data-slot="tabs-trigger"]')).map(
      (t) => t.textContent?.trim(),
    )
    expect(triggers).toEqual(['365 days', 'Custom version'])
  })
})
