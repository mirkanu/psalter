// @vitest-environment jsdom
// The daily plan's links to a day's psalm.
//
// Three places link to a day's psalm — the calendar cell, the day's own page
// and the homepage's "today's psalm" badge — and they must agree, or a
// visitor reaches the psalm by one route and finds it whole.
//
// The contract: the link carries the day's verses, so the psalm opens showing
// them; and a day with no range opens the psalm whole.
import { describe, it, expect, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup } from '@testing-library/react'
import { DailyCalendarClient } from '@/components/DailyCalendarClient'
import { TodayPsalmBadge } from '@/components/TodayPsalmBadge'
import { calendarDateToDayOfYear, dailyPsalmHref } from '@/lib/daily'

afterEach(() => {
  cleanup()
})

/**
 * The day of the year the calendar is showing: the calendar opens on the
 * current month, so the day under test is today's date in the year.
 */
function shownDay(): { day: number; dayOfYear: number } {
  const now = new Date()
  const day = now.getDate()
  return {
    day,
    dayOfYear: calendarDateToDayOfYear(now.getFullYear(), now.getMonth(), day),
  }
}

describe("the daily plan's links", () => {
  it("the calendar cell carries the day's verses", () => {
    const { day, dayOfYear } = shownDay()
    const readings = [
      {
        dayNumber: dayOfYear,
        psalmId: 1,
        startingVerse: 1,
        endingVerse: 6,
        psalm: { id: 1 },
      },
    ]
    const { container } = render(
      <DailyCalendarClient readings={readings} todayDay={dayOfYear} />,
    )
    const cell = container.querySelector(`a[aria-label*="Day ${dayOfYear},"]`)
    expect(cell).toBeTruthy()
    expect(cell?.getAttribute('href')).toBe('/psalms/1?verses=1-6')
    expect(cell?.getAttribute('aria-label')).toContain(`Psalm 1:1-6`)
  })

  it("the homepage's psalm for today carries the day's verses", () => {
    const { container } = render(
      <TodayPsalmBadge
        reading={{
          psalmId: 1,
          startingVerse: 1,
          endingVerse: 6,
          psalm: { id: 1 },
        }}
      />,
    )
    const link = container.querySelector('a')
    expect(link?.getAttribute('href')).toBe('/psalms/1?verses=1-6')
  })

  it('every link to the same day agrees', () => {
    const reading = { psalmId: 2, startingVerse: 7, endingVerse: 12, psalm: { id: 2 } }
    const fromCalendar = dailyPsalmHref(
      reading.psalmId,
      reading.startingVerse,
      reading.endingVerse,
    )
    const { container } = render(
      <TodayPsalmBadge
        reading={{
          psalmId: reading.psalmId,
          startingVerse: reading.startingVerse,
          endingVerse: reading.endingVerse,
          psalm: { id: reading.psalm.id },
        }}
      />,
    )
    expect(container.querySelector('a')?.getAttribute('href')).toBe(fromCalendar)
    expect(fromCalendar).toBe('/psalms/2?verses=7-12')
  })

  it('a day with no range opens the psalm whole', () => {
    const { container } = render(
      <TodayPsalmBadge
        reading={{ psalmId: 5, startingVerse: null, endingVerse: null, psalm: { id: 5 } }}
      />,
    )
    expect(container.querySelector('a')?.getAttribute('href')).toBe('/psalms/5')
  })
})
