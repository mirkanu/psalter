import { describe, it, expect, vi } from 'vitest'

// The query module imports the database client; the grouping function under
// test does not touch it, so the client is replaced rather than connected to.
vi.mock('@/db', () => ({ db: {} }))

import { groupTuneFitFeedbackByPair, type TuneFitFeedbackRow } from './tune-fit-feedback'

function makeRow(overrides: Partial<TuneFitFeedbackRow> = {}): TuneFitFeedbackRow {
  return {
    id: 1,
    psalmId: 10,
    psalmVersionId: null,
    psalmVersionLabel: null,
    tuneId: 100,
    note: null,
    source: 'visitor',
    createdAt: new Date('2026-12-20T10:00:00Z'),
    psalmName: 'The Lord is my Shepherd',
    tuneName: 'Ostend',
    ...overrides,
  }
}

describe('groupTuneFitFeedbackByPair', () => {
  it('returns no pairs when there are no reports', () => {
    expect(groupTuneFitFeedbackByPair([])).toEqual([])
  })

  it('lists one report as one pair with a count of one', () => {
    const pairs = groupTuneFitFeedbackByPair([
      makeRow({ id: 1, note: 'It does not sing well' }),
    ])
    expect(pairs).toHaveLength(1)
    expect(pairs[0].count).toBe(1)
    expect(pairs[0].psalmId).toBe(10)
    expect(pairs[0].tuneId).toBe(100)
    expect(pairs[0].psalmName).toBe('The Lord is my Shepherd')
    expect(pairs[0].tuneName).toBe('Ostend')
    expect(pairs[0].reports).toHaveLength(1)
    expect(pairs[0].reports[0].note).toBe('It does not sing well')
  })

  it('keeps two reports about the same pair as two reports on one pair', () => {
    const pairs = groupTuneFitFeedbackByPair([
      makeRow({ id: 1, note: 'first' }),
      makeRow({ id: 2, note: 'second' }),
    ])
    expect(pairs).toHaveLength(1)
    expect(pairs[0].count).toBe(2)
    expect(pairs[0].reports.map((r) => r.note)).toEqual(['second', 'first'])
  })

  it('orders the pair reported most first', () => {
    const pairs = groupTuneFitFeedbackByPair([
      makeRow({ id: 1, psalmId: 10, tuneId: 100 }),
      makeRow({ id: 2, psalmId: 11, tuneId: 200 }),
      makeRow({ id: 3, psalmId: 11, tuneId: 200 }),
    ])
    expect(pairs).toHaveLength(2)
    expect(pairs[0].psalmId).toBe(11)
    expect(pairs[0].count).toBe(2)
    expect(pairs[1].psalmId).toBe(10)
    expect(pairs[1].count).toBe(1)
  })

  it('orders the reports within a pair newest first', () => {
    const pairs = groupTuneFitFeedbackByPair([
      makeRow({ id: 1, note: 'older', createdAt: new Date('2026-12-01T09:00:00Z') }),
      makeRow({ id: 2, note: 'newer', createdAt: new Date('2026-12-20T09:00:00Z') }),
    ])
    expect(pairs[0].reports.map((r) => r.note)).toEqual(['newer', 'older'])
    expect(pairs[0].latestAt.toISOString()).toBe('2026-12-20T09:00:00.000Z')
  })

  it('records the psalm version a report named', () => {
    const pairs = groupTuneFitFeedbackByPair([
      makeRow({ id: 1, psalmVersionId: 55, psalmVersionLabel: '55a' }),
      makeRow({ id: 2, psalmVersionId: 55, psalmVersionLabel: '55a' }),
      makeRow({ id: 3, psalmVersionId: 56, psalmVersionLabel: '55b' }),
      makeRow({ id: 4, psalmVersionId: null, psalmVersionLabel: null }),
    ])
    expect(pairs[0].psalmVersionIds).toEqual([55, 56])
    expect(pairs[0].psalmVersionLabels).toEqual(['55a', '55b'])
    // Newest report first; the reports share a timestamp, so the newer id breaks the tie.
    expect(pairs[0].reports.map((r) => r.psalmVersionId)).toEqual([null, 56, 55, 55])
  })

  it('falls back to a readable name when the psalm or tune title is missing', () => {
    const pairs = groupTuneFitFeedbackByPair([
      makeRow({ id: 1, psalmName: null, tuneName: null }),
    ])
    expect(pairs[0].psalmName).toBe('Psalm 10')
    expect(pairs[0].tuneName).toBe('Tune 100')
  })
})
