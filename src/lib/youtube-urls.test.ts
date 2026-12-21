import { describe, it, expect, afterEach, vi } from 'vitest'
import { checkYoutubeUrl, youtubeWatchUrl } from './youtube-urls'
import { recordingTitleMatches } from './soundcloud-urls'

/**
 * The YouTube check is the mirror of the SoundCloud one: a video that
 * resolves answers 200 with its title, a video that cannot be played does
 * not, and a title that names another piece is reported as misfiled (but
 * still offered, because it plays).
 */
function mockFetch(response: { status: number; body: unknown }) {
  const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
    return {
      ok: response.status >= 200 && response.status < 300,
      status: response.status,
      json: async () => response.body,
    } as unknown as Response
  })
  return spy
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('youtubeWatchUrl', () => {
  it('rebuilds the watch address from the video id', () => {
    expect(youtubeWatchUrl('https://youtu.be/48H1SaT4Q8s?si=abc')).toBe(
      'https://www.youtube.com/watch?v=48H1SaT4Q8s',
    )
    expect(youtubeWatchUrl('https://www.youtube.com/watch?v=FLQX-TNRjvg&ab_channel=x')).toBe(
      'https://www.youtube.com/watch?v=FLQX-TNRjvg',
    )
  })

  it('has no address for something that is not a video', () => {
    expect(youtubeWatchUrl('https://hymnary.org/media/fetch/179495')).toBeNull()
    expect(youtubeWatchUrl('')).toBeNull()
  })
})

describe('checkYoutubeUrl', () => {
  it('reports a video that resolves', async () => {
    mockFetch({ status: 200, body: { title: 'Psalm 103 Tune: Ostend  Scottish Metrical Psalter 1650' } })
    const check = await checkYoutubeUrl(
      'Ostend',
      'https://youtu.be/48H1SaT4Q8s?si=abc',
      recordingTitleMatches,
    )
    expect(check.ok).toBe(true)
    expect(check.title).toBe('Psalm 103 Tune: Ostend  Scottish Metrical Psalter 1650')
    expect(check.mismatched).toBe(false)
  })

  it('reports a video that cannot be played', async () => {
    mockFetch({ status: 404, body: {} })
    const check = await checkYoutubeUrl(
      'Ostend',
      'https://youtu.be/48H1SaT4Q8s',
      recordingTitleMatches,
    )
    expect(check.ok).toBe(false)
    expect(check.title).toBeNull()
    expect(check.mismatched).toBe(false)
  })

  it('reports a video whose title names another piece', async () => {
    mockFetch({ status: 200, body: { title: 'The Sands of Time Are Sinking' } })
    const check = await checkYoutubeUrl(
      'Rutherford',
      'https://youtu.be/48H1SaT4Q8s',
      recordingTitleMatches,
    )
    expect(check.ok).toBe(true)
    expect(check.mismatched).toBe(true)
  })

  it('reports a failure as a failed check, and never throws', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async () => {
      throw new Error('network down')
    })
    const check = await checkYoutubeUrl(
      'Ostend',
      'https://youtu.be/48H1SaT4Q8s',
      recordingTitleMatches,
    )
    expect(check.ok).toBe(false)
    expect(check.status).toBe(0)
  })

  it('does not fetch an address that is not a video', async () => {
    const spy = mockFetch({ status: 200, body: {} })
    const check = await checkYoutubeUrl(
      'Crimond',
      'https://hymnary.org/media/fetch/179495',
      recordingTitleMatches,
    )
    expect(check.ok).toBe(false)
    expect(spy).not.toHaveBeenCalled()
  })
})
