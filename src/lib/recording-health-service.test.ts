// #122 — the server side of the recording failsafe.
//
// The decisions:
//   - a recording the site does not offer is never checked;
//   - a record younger than the TTL is the answer, and SoundCloud is not
//     contacted again;
//   - a stale or missing record is checked;
//   - the notification is claimed once, so two visitors arriving together
//     produce one email.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const { checkRecordingMock } = vi.hoisted(() => ({
  checkRecordingMock: vi.fn(async (_tune: string, _url: string) => ({
    ok: true as boolean,
    title: 'Psalm 4' as string | null,
    mismatched: false as boolean,
  })),
}))
vi.mock('./recording-check', () => ({ checkRecording: checkRecordingMock }))

import {
  checkAndRecord,
  findTuneForUrl,
  type RecordingHealthRow,
  type RecordingHealthStore,
} from './recording-health-service'

const WALLACE = 'https://soundcloud.com/connorq/psalm-4-tune-wallace'
const LIVE = 'https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv'

function makeStore(initial: RecordingHealthRow[] = []) {
  const rows = new Map<string, RecordingHealthRow>(
    initial.map((r) => [r.url, { ...r }]),
  )
  const store: RecordingHealthStore = {
    async get(url) {
      return rows.get(url) ?? null
    },
    async put(row) {
      const existing = rows.get(row.url)
      rows.set(row.url, {
        ...row,
        // The notification claim survives a re-check.
        notifiedAt: existing?.notifiedAt ?? null,
      })
    },
    async claimNotification(url, at) {
      const row = rows.get(url)
      if (!row || row.notifiedAt) return false
      row.notifiedAt = at
      return true
    },
    async releaseNotification(url) {
      const row = rows.get(url)
      if (row) row.notifiedAt = null
    },
  }
  return { store, rows }
}

beforeEach(() => {
  checkRecordingMock.mockReset()
  checkRecordingMock.mockResolvedValue({ ok: true, title: 'Psalm 4', mismatched: false })
})

describe('findTuneForUrl', () => {
  it('finds the tune whose stored URL it is', () => {
    const tune = findTuneForUrl(
      [{ id: 12, name: 'Wallace', url: WALLACE }],
      'https://soundcloud.com/connorq/psalm-4-tune-wallace',
    )
    expect(tune).toEqual({ id: 12, name: 'Wallace' })
  })

  it('ignores a share token — the same recording', () => {
    const tune = findTuneForUrl(
      [{ id: 12, name: 'Wallace', url: `${WALLACE}?si=abc` }],
      'https://soundcloud.com/connorq/psalm-4-tune-wallace',
    )
    expect(tune).toEqual({ id: 12, name: 'Wallace' })
  })

  it('finds a replacement the repository knows', () => {
    const tune = findTuneForUrl([], 'https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv')
    expect(tune?.name).toBe('Wallace')
  })

  it('does not know an address the site does not offer', () => {
    expect(findTuneForUrl([], 'https://soundcloud.com/someone-else/some-track')).toBeNull()
  })
})

describe('checkAndRecord', () => {
  it('answers from a fresh record without contacting SoundCloud', async () => {
    const { store } = makeStore([
      {
        url: 'https://soundcloud.com/connorq/psalm-4-tune-wallace',
        tune: 'Wallace',
        status: 'ok',
        title: 'Psalm 4',
        lastCheckedAt: new Date(),
        notifiedAt: null,
      },
    ])
    const outcome = await checkAndRecord(
      store,
      'https://soundcloud.com/connorq/psalm-4-tune-wallace',
      WALLACE,
      { id: 12, name: 'Wallace' },
    )
    expect(outcome.kind).toBe('ok')
    expect(checkRecordingMock).not.toHaveBeenCalled()
  })

  it('checks again when the record is stale', async () => {
    const stale = new Date(Date.now() - 13 * 60 * 60 * 1000)
    const { store } = makeStore([
      {
        url: 'https://soundcloud.com/connorq/psalm-4-tune-wallace',
        tune: 'Wallace',
        status: 'ok',
        title: 'Psalm 4',
        lastCheckedAt: stale,
        notifiedAt: null,
      },
    ])
    const outcome = await checkAndRecord(
      store,
      'https://soundcloud.com/connorq/psalm-4-tune-wallace',
      WALLACE,
      { id: 12, name: 'Wallace' },
    )
    expect(outcome.kind).toBe('ok')
    expect(checkRecordingMock).toHaveBeenCalledTimes(1)
  })

  it('checks a recording it has never checked', async () => {
    const { store } = makeStore()
    const outcome = await checkAndRecord(
      store,
      'https://soundcloud.com/connorq/psalm-4-tune-wallace',
      WALLACE,
      { id: 12, name: 'Wallace' },
    )
    expect(outcome.kind).toBe('ok')
    expect(checkRecordingMock).toHaveBeenCalledTimes(1)
  })

  it('reports a dead recording and claims the notification', async () => {
    checkRecordingMock.mockResolvedValue({ ok: false, title: null, mismatched: false })
    const { store } = makeStore()
    const outcome = await checkAndRecord(
      store,
      'https://soundcloud.com/connorq/psalm-4-tune-wallace',
      WALLACE,
      { id: 12, name: 'Wallace' },
    )
    expect(outcome.kind).toBe('dead')
    expect((outcome as { claimed: boolean }).claimed).toBe(true)
  })

  it('does not claim the notification a second time', async () => {
    checkRecordingMock.mockResolvedValue({ ok: false, title: null, mismatched: false })
    const { store, rows } = makeStore()
    const url = 'https://soundcloud.com/connorq/psalm-4-tune-wallace'
    const first = await checkAndRecord(store, url, WALLACE, { id: 12, name: 'Wallace' })
    expect((first as { claimed: boolean }).claimed).toBe(true)

    // A later visit: the record is fresh, so no check, and no claim.
    const second = await checkAndRecord(store, url, WALLACE, { id: 12, name: 'Wallace' })
    expect(second.kind).toBe('dead')
    expect((second as { claimed: boolean }).claimed).toBe(false)
    expect(rows.get(url)?.notifiedAt).not.toBeNull()
  })
})
