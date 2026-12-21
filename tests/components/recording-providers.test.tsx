// @vitest-environment jsdom
// #192 — the recording a tune offers, whichever provider holds it.
//
// The behaviour contracts:
//   1. The SoundCloud recording plays in place, while it plays.
//   2. When the SoundCloud recording cannot play, the tune's YouTube
//      recording is offered instead — in a panel, because a 16:9 embed does
//      not fit the mini bar.
//   3. A tune whose only recording is a YouTube one offers that recording.
//   4. The provider is never offered as a choice: there is one recording
//      source, and no switch for it.
import { describe, it, expect, afterEach, vi } from 'vitest'
import { render, cleanup, waitFor, fireEvent } from '@testing-library/react'
import { PlayMiniBar } from '@/components/singing/PlayMiniBar'
import { resetRecordingHealthCache } from '@/hooks/useRecordingHealth'

const SOUNDCLOUD = 'https://soundcloud.com/scottishpsalmody/psalm-85-ebenezer-sing-psalms'
const YOUTUBE = 'https://youtu.be/48H1SaT4Q8s?si=6md7Zpqzx4O_AlRr'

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

describe('PlayMiniBar — the recording it plays, whichever provider holds it', () => {
  it('plays the SoundCloud recording in place while it can play', async () => {
    stubHealth('ok')
    const { container } = renderBar({ soundcloudUrl: SOUNDCLOUD, youtubeUrl: YOUTUBE })
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull(), { timeout: 3000 })
    const src = decodeURIComponent(container.querySelector('iframe')!.getAttribute('src') ?? '')
    expect(src).toContain('soundcloud.com')
    // The YouTube recording is not offered as a second source.
    expect(container.querySelector('[data-recording-panel-trigger]')).toBeNull()
  })

  it('offers the YouTube recording when the SoundCloud one cannot play', async () => {
    stubHealth('dead')
    const { container } = renderBar({ soundcloudUrl: SOUNDCLOUD, youtubeUrl: YOUTUBE })
    await waitFor(
      () => expect(container.querySelector('[data-recording-panel-trigger]')).not.toBeNull(),
      { timeout: 3000 },
    )
    // The broken SoundCloud player is not mounted at all.
    expect(container.querySelector('iframe')).toBeNull()
  })

  it('offers the YouTube recording for a tune whose only recording is one', async () => {
    stubHealth('ok')
    const { container } = renderBar({ soundcloudUrl: null, youtubeUrl: YOUTUBE })
    await waitFor(
      () => expect(container.querySelector('[data-recording-panel-trigger]')).not.toBeNull(),
      { timeout: 3000 },
    )
    expect(container.querySelector('iframe')).toBeNull()
  })

  it('opens the recording in a panel, and closes it again', async () => {
    stubHealth('dead')
    const { container } = renderBar({ soundcloudUrl: SOUNDCLOUD, youtubeUrl: YOUTUBE })
    await waitFor(
      () => expect(container.querySelector('[data-recording-panel-trigger]')).not.toBeNull(),
      { timeout: 3000 },
    )

    fireEvent.click(container.querySelector('[data-recording-panel-trigger]')!)
    await waitFor(() => expect(document.querySelector('[data-recording-panel]')).not.toBeNull())

    const embed = document.querySelector('[data-recording-panel] iframe')
    expect(embed).not.toBeNull()
    expect(embed!.getAttribute('src')).toBe('https://www.youtube.com/embed/48H1SaT4Q8s')
    // The panel carries the lyrics disclaimer.
    expect(document.querySelector('[data-recording-disclaimer]')?.textContent).toContain(
      'Lyrics in recording may not match',
    )

    // Escape closes it.
    fireEvent.keyDown(window, { key: 'Escape' })
    await waitFor(() => expect(document.querySelector('[data-recording-panel]')).toBeNull())
  })

  it('closes the panel when the recording is tapped outside', async () => {
    stubHealth('dead')
    const { container } = renderBar({ soundcloudUrl: null, youtubeUrl: YOUTUBE })
    await waitFor(
      () => expect(container.querySelector('[data-recording-panel-trigger]')).not.toBeNull(),
      { timeout: 3000 },
    )
    fireEvent.click(container.querySelector('[data-recording-panel-trigger]')!)
    await waitFor(() => expect(document.querySelector('[data-recording-panel]')).not.toBeNull())

    fireEvent.click(document.querySelector('[data-recording-panel]')!)
    await waitFor(() => expect(document.querySelector('[data-recording-panel]')).toBeNull())
  })

  it('offers no recording at all for a tune with none', () => {
    stubHealth('ok')
    const { container } = renderBar({ soundcloudUrl: null, youtubeUrl: null })
    expect(container.querySelector('iframe')).toBeNull()
    expect(container.querySelector('[data-recording-panel-trigger]')).toBeNull()
  })
})
