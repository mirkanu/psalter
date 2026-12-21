// #122 — the server side of the recording failsafe.
//
// The decisions:
//   - a recording the site does not offer is never checked;
//   - a record younger than the TTL is the answer, and the provider is not
//     contacted again;
//   - a stale or missing record is checked;
//   - the notification is claimed once, so two visitors arriving together
//     produce one email;
//   - the provider the recording is on decides which service is asked, and
//     is recorded with the result.
import { describe, it, expect, vi, beforeEach } from 'vitest'

const { checkRecordingMock, checkYoutubeRecordingMock } = vi.hoisted(() => ({
  checkRecordingMock: vi.fn(async (_tune: string, _url: string) => ({
    ok: true as boolean,
    title: 'Psalm 4' as string | null,
    mismatched: false as boolean,
  })),
  checkYoutubeRecordingMock: vi.fn(async (_tune: string, _url: string) => ({
    ok: true as boolean,
    title: 'Psalm 103' as string | null,
    mismatched: false as boolean,
  })),
}))
vi.mock('./recording-check', () => ({
  checkRecording: checkRecordingMock,
  checkYoutubeRecording: checkYoutubeRecordingMock,
}))

import {
  checkAndRecord,
  findTuneForUrl,
  type RecordingHealthRow,
  type RecordingHealthStore,
} from './recording-health-service'

const WALLACE = 'https://soundcloud.com/connorq/psalm-4-tune-wallace'
const LIVE = 'https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv'
const YOUTUBE = 'https://youtu.be/48H1SaT4Q8s?si=6md7Zpqzx4O_AlRr'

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
  checkYoutubeRecordingMock.mockReset()
  checkYoutubeRecordingMock.mockResolvedValue({ ok: true, title: 'Psalm 103', mismatched: false })
})

describe('findTuneForUrl', () => {
  it('finds the tune whose stored URL it is', () => {
    const tune = findTuneForUrl(
      [{ id: 12, name: 'Wallace', url: WALLACE, youtubeUrl: null }],
      'https://soundcloud.com/connorq/psalm-4-tune-wallace',
      'soundcloud',
    )
    expect(tune).toEqual({ id: 12, name: 'Wallace', provider: 'soundcloud' })
  })

  it('ignores a share token — the same recording', () => {
    const tune = findTuneForUrl(
      [{ id: 12, name: 'Wallace', url: `${WALLACE}?si=abc`, youtubeUrl: null }],
      'https://soundcloud.com/connorq/psalm-4-tune-wallace',
      'soundcloud',
    )
    expect(tune).toEqual({ id: 12, name: 'Wallace', provider: 'soundcloud' })
  })

  it('finds a replacement the repository knows', () => {
    const tune = findTuneForUrl([], LIVE, 'soundcloud')
    expect(tune?.name).toBe('Wallace')
  })

  it('does not know an address the site does not offer', () => {
    expect(findTuneForUrl([], 'https://soundcloud.com/someone-else/some-track', 'soundcloud')).toBeNull()
  })

  it('finds the tune whose YouTube recording it is, whatever shape the link takes', () => {
    const rows = [{ id: 7, name: 'Ostend', url: null, youtubeUrl: YOUTUBE }]
    expect(findTuneForUrl(rows, 'youtube:48H1SaT4Q8s', 'youtube')).toEqual({
      id: 7,
      name: 'Ostend',
      provider: 'youtube',
    })
    // The same video, written another way.
    expect(
      findTuneForUrl(
        [{ id: 7, name: 'Ostend', url: null, youtubeUrl: 'https://www.youtube.com/watch?v=48H1SaT4Q8s' }],
        'youtube:48H1SaT4Q8s',
        'youtube',
      )?.id,
    ).toBe(7)
  })

  it('does not match a YouTube recording against a SoundCloud one', () => {
    const rows = [{ id: 7, name: 'Ostend', url: WALLACE, youtubeUrl: null }]
    expect(findTuneForUrl(rows, 'youtube:48H1SaT4Q8s', 'youtube')).toBeNull()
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
        provider: 'soundcloud',
        lastCheckedAt: new Date(),
        notifiedAt: null,
      },
    ])
    const outcome = await checkAndRecord(
      store,
      'https://soundcloud.com/connorq/psalm-4-tune-wallace',
      WALLACE,
      { id: 12, name: 'Wallace', provider: 'soundcloud' },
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
        provider: 'soundcloud',
        lastCheckedAt: stale,
        notifiedAt: null,
      },
    ])
    const outcome = await checkAndRecord(
      store,
      'https://soundcloud.com/connorq/psalm-4-tune-wallace',
      WALLACE,
      { id: 12, name: 'Wallace', provider: 'soundcloud' },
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
      { id: 12, name: 'Wallace', provider: 'soundcloud' },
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
      { id: 12, name: 'Wallace', provider: 'soundcloud' },
    )
    expect(outcome.kind).toBe('dead')
    expect((outcome as { claimed: boolean }).claimed).toBe(true)
  })

  it('does not claim the notification a second time', async () => {
    checkRecordingMock.mockResolvedValue({ ok: false, title: null, mismatched: false })
    const { store, rows } = makeStore()
    const url = 'https://soundcloud.com/connorq/psalm-4-tune-wallace'
    const first = await checkAndRecord(store, url, WALLACE, {
      id: 12,
      name: 'Wallace',
      provider: 'soundcloud',
    })
    expect((first as { claimed: boolean }).claimed).toBe(true)

    // A later visit: the record is fresh, so no check, and no claim.
    const second = await checkAndRecord(store, url, WALLACE, {
      id: 12,
      name: 'Wallace',
      provider: 'soundcloud',
    })
    expect(second.kind).toBe('dead')
    expect((second as { claimed: boolean }).claimed).toBe(false)
    expect(rows.get(url)?.notifiedAt).not.toBeNull()
  })

  it('checks a YouTube recording against YouTube, and records the provider', async () => {
    const { store, rows } = makeStore()
    const outcome = await checkAndRecord(store, 'youtube:48H1SaT4Q8s', YOUTUBE, {
      id: 7,
      name: 'Ostend',
      provider: 'youtube',
    })
    expect(outcome.kind).toBe('ok')
    expect(outcome.provider).toBe('youtube')
    expect(checkYoutubeRecordingMock).toHaveBeenCalledTimes(1)
    expect(checkRecordingMock).not.toHaveBeenCalled()
    expect(rows.get('youtube:48H1SaT4Q8s')?.provider).toBe('youtube')
  })

  it('reports a dead YouTube recording and claims the notification', async () => {
    checkYoutubeRecordingMock.mockResolvedValue({ ok: false, title: null, mismatched: false })
    const { store } = makeStore()
    const outcome = await checkAndRecord(store, 'youtube:48H1SaT4Q8s', YOUTUBE, {
      id: 7,
      name: 'Ostend',
      provider: 'youtube',
    })
    expect(outcome.kind).toBe('dead')
    expect((outcome as { claimed: boolean }).claimed).toBe(true)
  })
})
