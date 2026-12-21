// @vitest-environment jsdom
// #192 — the fallback recording is played inline, in the slot the SoundCloud
// recording occupies.
//
// The rules:
//   - the fallback never plays smaller than the provider's smallest real
//     player (248x140), because below that the embed is a poster with the
//     video positioned off-screen — it looks like a recording and does
//     nothing when it is tapped;
//   - a slot too small for that grows to hold it;
//   - nothing is opened over the page: no panel, no modal, no dialog — an
//     overlay that covers the lyrics is a recording that is not really
//     offered;
//   - the fallback is not loaded at all while the recording it replaces can
//     play.
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, waitFor } from '@testing-library/react'
import { RecordingSourcePlayer } from '@/components/recording/RecordingSourcePlayer'
import { resetRecordingHealthCache } from '@/hooks/useRecordingHealth'
import {
  fallbackVideoSize,
  resolveRecordingSources,
} from '@/lib/recording-providers'

const SOUNDCLOUD = 'https://soundcloud.com/scottishpsalmody/psalm-85-ebenezer-sing-psalms'
const YOUTUBE = 'https://youtu.be/48H1SaT4Q8s?si=6md7Zpqzx4O_AlRr'

/** The site's answer about one recording. */
function stubHealth(status: 'ok' | 'dead') {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.includes('/api/recordings/health')) {
      const answer = url.includes('youtu.be') ? 'ok' : status
      return {
        ok: true,
        status: 200,
        json: async () => ({
          ok: answer === 'ok',
          status: answer,
          title: null,
          tune: null,
          provider: url.includes('youtu.be') ? 'youtube' : 'soundcloud',
        }),
      } as unknown as Response
    }
    return { ok: true, status: 200, json: async () => ({}) } as unknown as Response
  })
}

afterEach(() => {
  cleanup()
  resetRecordingHealthCache()
  vi.restoreAllMocks()
})

const SOURCES = resolveRecordingSources({
  soundcloudUrl: SOUNDCLOUD,
  youtubeUrl: YOUTUBE,
})

describe('the fallback recording, inline', () => {
  it('never plays smaller than the smallest size the provider really plays', async () => {
    stubHealth('dead')
    // The three slots the site plays a recording in.
    for (const height of [56, 166, 96]) {
      const { container, unmount } = render(
        <RecordingSourcePlayer sources={SOURCES} tuneName="Ostend" height={height} />,
      )
      await waitFor(
        () => expect(container.querySelector('[data-provider="youtube"]')).not.toBeNull(),
        { timeout: 3000 },
      )
      const iframe = container.querySelector('iframe[data-provider="youtube"]') as HTMLIFrameElement
      const size = fallbackVideoSize(height)
      expect(iframe.style.height).toBe(`${size.height}px`)
      expect(iframe.style.width).toBe(`${size.width}px`)
      // 16:9, and never below the provider's minimum.
      expect(size.height).toBeGreaterThanOrEqual(144)
      expect(size.width).toBeGreaterThanOrEqual(256)
      expect(Math.round((size.width / size.height) * 100)).toBe(Math.round((16 / 9) * 100))
      unmount()
    }
  })

  it('opens nothing over the page', async () => {
    stubHealth('dead')
    render(<RecordingSourcePlayer sources={SOURCES} tuneName="Ostend" height={56} />)
    await waitFor(
      () => expect(document.querySelector('[data-provider="youtube"]')).not.toBeNull(),
      { timeout: 3000 },
    )
    expect(document.querySelector('[data-recording-panel]')).toBeNull()
    expect(document.querySelector('[data-recording-panel-trigger]')).toBeNull()
    expect(document.querySelector('[role="dialog"]')).toBeNull()
  })

  it('is not loaded while the recording it replaces can play', async () => {
    stubHealth('ok')
    const { container } = render(
      <RecordingSourcePlayer sources={SOURCES} tuneName="Ostend" height={56} />,
    )
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull(), { timeout: 3000 })
    expect(container.querySelector('[data-provider="youtube"]')).toBeNull()
  })

  it('carries the same lyrics disclaimer as the recording it replaces', async () => {
    stubHealth('dead')
    const { container } = render(
      <RecordingSourcePlayer
        sources={SOURCES}
        tuneName="Ostend"
        height={56}
        disclaimer={<span data-audio-disclaimer>Lyrics in recording may not match current psalm</span>}
      />,
    )
    await waitFor(
      () => expect(container.querySelector('[data-provider="youtube"]')).not.toBeNull(),
      { timeout: 3000 },
    )
    expect(container.querySelector('[data-audio-disclaimer]')?.textContent).toContain(
      'Lyrics in recording may not match',
    )
  })
})
