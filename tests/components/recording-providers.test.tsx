// @vitest-environment jsdom
// #192 — the recording a tune offers, whichever provider holds it.
//
// The behaviour contracts:
//   1. The SoundCloud recording plays in place, while it plays.
//   2. When the SoundCloud recording cannot play, the tune's YouTube
//      recording is played **in the same slot** — the same position, the same
//      height, and no panel or modal anywhere.
//   3. A tune whose only recording is a YouTube one offers that recording.
//   4. The provider is never offered as a choice: there is one recording
//      source, and no switch for it.
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, waitFor } from '@testing-library/react'
import { PlayMiniBar } from '@/components/singing/PlayMiniBar'
import { resetRecordingHealthCache } from '@/hooks/useRecordingHealth'

const SOUNDCLOUD = 'https://soundcloud.com/scottishpsalmody/psalm-85-ebenezer-sing-psalms'
const YOUTUBE = 'https://youtu.be/48H1SaT4Q8s?si=6md7Zpqzx4O_AlRr'
const YOUTUBE_EMBED = 'https://www.youtube.com/embed/48H1SaT4Q8s'

/** The site's answer about one recording. */
function stubHealth(status: 'ok' | 'dead') {
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.includes('/api/recordings/health')) {
      // The answer is per recording: the SoundCloud one may be dead while
      // the YouTube one is perfectly alive.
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

function renderBar(props: {
  soundcloudUrl?: string | null
  youtubeUrl?: string | null
}) {
  return render(
    <PlayMiniBar
      abc=""
      mounted
      visible
      onCollapse={() => {}}
      isPlaying={false}
      onPlayingChange={() => {}}
      soundcloudUrl={props.soundcloudUrl ?? null}
      youtubeUrl={props.youtubeUrl ?? null}
      tuneName="Ostend"
    />,
  )
}

/** No panel, no modal, no dialog: the recording is played in place. */
function expectNoOverlay() {
  expect(document.querySelector('[data-recording-panel]')).toBeNull()
  expect(document.querySelector('[data-recording-panel-trigger]')).toBeNull()
  expect(document.querySelector('[role="dialog"]')).toBeNull()
}

describe('PlayMiniBar — the recording it plays, whichever provider holds it', () => {
  it('plays the SoundCloud recording in place while it can play', async () => {
    stubHealth('ok')
    const { container } = renderBar({ soundcloudUrl: SOUNDCLOUD, youtubeUrl: YOUTUBE })
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull(), { timeout: 3000 })
    const src = decodeURIComponent(container.querySelector('iframe')!.getAttribute('src') ?? '')
    expect(src).toContain('soundcloud.com')
    // The YouTube recording is not offered as a second source, and its
    // player is not loaded at all.
    expect(container.querySelector('[data-provider="youtube"]')).toBeNull()
    expectNoOverlay()
  })

  it('plays the YouTube recording in the same slot when the SoundCloud one cannot play', async () => {
    stubHealth('dead')
    const { container } = renderBar({ soundcloudUrl: SOUNDCLOUD, youtubeUrl: YOUTUBE })
    await waitFor(
      () => expect(container.querySelector('[data-provider="youtube"]')).not.toBeNull(),
      { timeout: 3000 },
    )

    const iframe = container.querySelector('iframe[data-provider="youtube"]')!
    expect(iframe.getAttribute('src')).toBe(YOUTUBE_EMBED)
    // The fallback is never played smaller than the provider's smallest real
    // player: below 248x140 the embed is a poster that does nothing when it
    // is tapped. The bar grows to hold it.
    expect(iframe.style.height).toBe('144px')
    expect(iframe.style.width).toBe('256px')
    // The broken SoundCloud player is not mounted at all.
    expect(container.querySelector('iframe[data-legacy-soundcloud]')).toBeNull()
    // And nothing is opened over the page.
    expectNoOverlay()
  })

  it('plays the YouTube recording for a tune whose only recording is one', async () => {
    stubHealth('ok')
    const { container } = renderBar({ soundcloudUrl: null, youtubeUrl: YOUTUBE })
    await waitFor(
      () => expect(container.querySelector('[data-provider="youtube"]')).not.toBeNull(),
      { timeout: 3000 },
    )
    expect(container.querySelector('iframe')!.getAttribute('src')).toBe(YOUTUBE_EMBED)
    expectNoOverlay()
  })

  it('shows the plain notice for a dead recording when the tune holds no other', async () => {
    stubHealth('dead')
    const { container } = renderBar({ soundcloudUrl: SOUNDCLOUD, youtubeUrl: null })
    await waitFor(
      () => expect(container.querySelector('[data-recording-unavailable]')).not.toBeNull(),
      { timeout: 3000 },
    )
    expect(container.textContent).toContain('no longer available')
    expectNoOverlay()
  })

  it('offers no recording at all for a tune with none', () => {
    stubHealth('ok')
    const { container } = renderBar({ soundcloudUrl: null, youtubeUrl: null })
    expect(container.querySelector('iframe')).toBeNull()
    expectNoOverlay()
  })
})
