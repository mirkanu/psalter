// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import {
  changelogDateInputValue,
  formatChangelogDate,
  parseChangelogDate,
  todayChangelogDateValue,
} from './changelog-date'

describe('parseChangelogDate', () => {
  it('reads a calendar day as midnight UTC', () => {
    const result = parseChangelogDate('2026-12-16')
    expect('date' in result && result.date.toISOString()).toBe('2026-12-16T00:00:00.000Z')
  })

  it('trims the value', () => {
    const result = parseChangelogDate('  2026-12-16 ')
    expect('date' in result && result.date.toISOString()).toBe('2026-12-16T00:00:00.000Z')
  })

  it('refuses a value that is not a calendar day', () => {
    expect('error' in parseChangelogDate('16 December 2026')).toBe(true)
    expect('error' in parseChangelogDate('2026-12')).toBe(true)
    expect('error' in parseChangelogDate('2026/12/16')).toBe(true)
    expect('error' in parseChangelogDate('')).toBe(true)
    expect('error' in parseChangelogDate(undefined)).toBe(true)
    expect('error' in parseChangelogDate(20261216)).toBe(true)
  })

  it('refuses a day that does not exist', () => {
    expect('error' in parseChangelogDate('2026-02-30')).toBe(true)
    expect('error' in parseChangelogDate('2025-02-29')).toBe(true)
  })

  it('accepts a leap day in a leap year', () => {
    expect('error' in parseChangelogDate('2024-02-29')).toBe(false)
  })
})

describe('changelogDateInputValue', () => {
  it('reads the day in UTC', () => {
    expect(changelogDateInputValue(new Date('2026-12-16T00:00:00.000Z'))).toBe('2026-12-16')
    // An instant late in the UTC day is still that day.
    expect(changelogDateInputValue(new Date('2026-12-16T23:30:00.000Z'))).toBe('2026-12-16')
  })
})

describe('formatChangelogDate', () => {
  it('shows the day in UTC, so every visitor reads the same day', () => {
    expect(formatChangelogDate(new Date('2026-12-16T00:00:00.000Z'))).toBe('16 December 2026')
  })
})

describe('todayChangelogDateValue', () => {
  it('is today in UTC', () => {
    expect(todayChangelogDateValue(new Date('2026-12-16T09:00:00.000Z'))).toBe('2026-12-16')
  })
})
