// #122 — the endpoint the page asks about a recording.
//
// The rules:
//   - an address the site does not offer is refused, and never fetched;
//   - a recording that cannot play is reported as dead;
//   - the congregation is emailed once per recording, and not again.
import { describe, it, expect, vi, beforeEach } from 'vitest'

type Row = {
  url: string
  tune: string | null
  status: string
  title: string | null
  lastCheckedAt: Date
  notifiedAt: Date | null
}

const { dbState, checkRecordingMock, checkYoutubeRecordingMock, sendAlertMock } = vi.hoisted(() => ({
  dbState: {
    tuneRows: [] as {
      id: number
      name: string | null
      url: string | null
      youtubeUrl: string | null
    }[],
    rows: new Map<string, Row>(),
  },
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
  sendAlertMock: vi.fn(
    async (_input: {
      tune: string | null
      url: string
      page: string | null
      provider?: string | null
    }) => ({
      ok: true as boolean,
      id: 'msg-1' as string,
      error: undefined as string | undefined,
    }),
  ),
}))

vi.mock('@/lib/recording-check', () => ({
  checkRecording: checkRecordingMock,
  checkYoutubeRecording: checkYoutubeRecordingMock,
  SOUNDCLOUD_URL_PATTERN: /^https:\/\/(?:[a-z0-9-]+\.)*soundcloud\.com\//i,
}))
vi.mock('@/lib/recording-alert-email', () => ({ sendRecordingAlert: sendAlertMock }))

// A tiny drizzle-shaped fake: only the four calls the service makes.
vi.mock('@/db', () => {
  const db = {
    select: (fields?: unknown) => ({
      from: (table: unknown) => ({
        where: () => {
          const fromTuneTable = (fields as { url?: unknown } | undefined)?.url !== undefined
          const chain = {
            limit: async (n: number) => {
              if (fromTuneTable) return dbState.tuneRows.slice(0, n)
              return [...dbState.rows.values()].slice(0, n)
            },
            then: (resolve: (v: unknown) => void) =>
              Promise.resolve(fromTuneTable ? dbState.tuneRows : [...dbState.rows.values()]).then(
                resolve,
              ),
          }
          return chain
        },
      }),
    }),
    insert: () => ({
      values: (values: Row) => ({
        onConflictDoUpdate: async () => {
          const existing = dbState.rows.get(values.url)
          dbState.rows.set(values.url, {
            ...values,
            notifiedAt: existing?.notifiedAt ?? null,
          })
          return undefined
        },
      }),
    }),
    update: () => ({
      set: (values: Partial<Row>) => ({
        where: () => {
          const apply = () => {
            const claimed: { url: string }[] = []
            for (const row of dbState.rows.values()) {
              if (values.notifiedAt instanceof Date) {
                if (row.notifiedAt) continue
                row.notifiedAt = values.notifiedAt
                claimed.push({ url: row.url })
              } else if (values.notifiedAt === null) {
                row.notifiedAt = null
              }
            }
            return claimed
          }
          return {
            returning: async () => apply(),
            then: (resolve: (v: unknown) => void) => Promise.resolve(apply()).then(resolve),
          }
        },
      }),
    }),
  }
  return { db }
})

import { GET } from './route'
import { resetRateLimit } from '@/lib/rate-limit'

const WALLACE = 'https://soundcloud.com/connorq/psalm-4-tune-wallace'
const YOUTUBE = 'https://youtu.be/48H1SaT4Q8s?si=6md7Zpqzx4O_AlRr'

function req(url: string, ip = '203.0.113.1') {
  return new Request(`http://test/api/recordings/health?url=${encodeURIComponent(url)}`, {
    headers: { 'x-forwarded-for': ip },
  })
}

beforeEach(() => {
  resetRateLimit()
  dbState.tuneRows = [
    { id: 12, name: 'Wallace', url: WALLACE, youtubeUrl: null },
    { id: 7, name: 'Ostend', url: null, youtubeUrl: YOUTUBE },
  ]
  dbState.rows.clear()
  checkRecordingMock.mockReset()
  checkRecordingMock.mockResolvedValue({ ok: true, title: 'Psalm 4', mismatched: false })
  checkYoutubeRecordingMock.mockReset()
  checkYoutubeRecordingMock.mockResolvedValue({ ok: true, title: 'Psalm 103', mismatched: false })
  sendAlertMock.mockReset()
  sendAlertMock.mockResolvedValue({ ok: true, id: 'msg-1', error: undefined })
})

describe('GET /api/recordings/health', () => {
  it('answers 400 for something that is not a recording address', async () => {
    const res = await GET(req('https://example.com/track') as never)
    expect(res.status).toBe(400)
    expect(checkRecordingMock).not.toHaveBeenCalled()
  })

  it('answers 400 for an address that is not a recording of a tune', async () => {
    const res = await GET(req('https://hymnary.org/media/fetch/179495') as never)
    expect(res.status).toBe(400)
    expect(checkRecordingMock).not.toHaveBeenCalled()
    expect(checkYoutubeRecordingMock).not.toHaveBeenCalled()
  })

  it('refuses an address the site does not offer, and does not fetch it', async () => {
    const res = await GET(req('https://soundcloud.com/someone-else/track') as never)
    expect(res.status).toBe(404)
    expect(checkRecordingMock).not.toHaveBeenCalled()
    expect(sendAlertMock).not.toHaveBeenCalled()
  })

  it('reports a recording that can play', async () => {
    const res = await GET(req(WALLACE) as never)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.ok).toBe(true)
    expect(json.status).toBe('ok')
    expect(json.tune).toBe('Wallace')
    expect(sendAlertMock).not.toHaveBeenCalled()
  })

  it('reports a recording that cannot play, and emails the congregation once', async () => {
    checkRecordingMock.mockResolvedValue({ ok: false, title: null, mismatched: false })
    const res = await GET(req(WALLACE) as never)
    const json = await res.json()
    expect(json.ok).toBe(false)
    expect(json.status).toBe('dead')
    expect(sendAlertMock).toHaveBeenCalledTimes(1)
    expect(sendAlertMock.mock.calls[0]?.[0].tune).toBe('Wallace')

    // A second visit: the record is fresh, so no email.
    const again = await GET(req(WALLACE, '203.0.113.2') as never)
    expect(again.status).toBe(200)
    expect(sendAlertMock).toHaveBeenCalledTimes(1)
  })

  it('does not email again after a restart — the record remembers', async () => {
    checkRecordingMock.mockResolvedValue({ ok: false, title: null, mismatched: false })
    await GET(req(WALLACE) as never)
    expect(sendAlertMock).toHaveBeenCalledTimes(1)
    // The row keeps its notifiedAt, so the next request claims nothing.
    const row = dbState.rows.get('https://soundcloud.com/connorq/psalm-4-tune-wallace')
    expect(row?.notifiedAt).not.toBeNull()
    await GET(req(WALLACE, '203.0.113.3') as never)
    expect(sendAlertMock).toHaveBeenCalledTimes(1)
  })

  it('tries again later when the email could not be sent', async () => {
    checkRecordingMock.mockResolvedValue({ ok: false, title: null, mismatched: false })
    sendAlertMock.mockResolvedValue({ ok: false, id: '', error: 'resend down' })
    await GET(req(WALLACE) as never)
    expect(sendAlertMock).toHaveBeenCalledTimes(1)
    const row = dbState.rows.get('https://soundcloud.com/connorq/psalm-4-tune-wallace')
    expect(row?.notifiedAt).toBeNull()

    // The claim was released, so the next visit tries the email again.
    await GET(req(WALLACE, '203.0.113.4') as never)
    expect(sendAlertMock).toHaveBeenCalledTimes(2)
  })

  it('checks a YouTube recording against YouTube, and says which provider it is', async () => {
    const res = await GET(req(YOUTUBE) as never)
    expect(res.status).toBe(200)
    const json = await res.json()
    expect(json.ok).toBe(true)
    expect(json.status).toBe('ok')
    expect(json.tune).toBe('Ostend')
    expect(json.provider).toBe('youtube')
    expect(checkYoutubeRecordingMock).toHaveBeenCalledTimes(1)
    expect(checkRecordingMock).not.toHaveBeenCalled()
  })

  it('refuses a YouTube address the site does not offer', async () => {
    const res = await GET(req('https://youtu.be/aaaaaaaaaaa') as never)
    expect(res.status).toBe(404)
    expect(checkYoutubeRecordingMock).not.toHaveBeenCalled()
    expect(sendAlertMock).not.toHaveBeenCalled()
  })

  it('reports a YouTube recording that cannot play, and emails the congregation once', async () => {
    checkYoutubeRecordingMock.mockResolvedValue({ ok: false, title: null, mismatched: false })
    const res = await GET(req(YOUTUBE) as never)
    const json = await res.json()
    expect(json.ok).toBe(false)
    expect(json.status).toBe('dead')
    expect(sendAlertMock).toHaveBeenCalledTimes(1)
    expect(sendAlertMock.mock.calls[0]?.[0].tune).toBe('Ostend')
    expect(sendAlertMock.mock.calls[0]?.[0].provider).toBe('youtube')
  })

  it('answers 429 when one place asks too often', async () => {
    let sawTooMany = false
    for (let i = 0; i < 65; i++) {
      const res = await GET(req(WALLACE, '203.0.113.9') as never)
      if (res.status === 429) {
        sawTooMany = true
        break
      }
    }
    expect(sawTooMany).toBe(true)
  })
})
