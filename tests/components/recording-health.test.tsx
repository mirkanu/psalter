// @vitest-environment jsdom
// #122, #32 — a recording that cannot play.
//
// Three behaviour contracts:
//   1. A deleted recording is replaced by the congregation's live recording
//      of the same tune, and the player points at that.
//   2. A deleted recording with no replacement is offered as nothing — the
//      player never opens the SoundCloud widget on a URL that cannot play.
//   3. The tune page's player falls back to the tune's YouTube recording
//      when there is no usable SoundCloud recording.
import { describe, it, expect, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, fireEvent, waitFor } from '@testing-library/react'
import { PlayMiniBar } from '@/components/singing/PlayMiniBar'
import { TuneAudioPlayer } from '@/components/TuneAudioPlayer'

const DEAD_WALLACE =
  'https://soundcloud.com/connorq/psalm-4-tune-wallace?si=821d619c683e4576ac5c676b4a527e0c'
const LIVE_WALLACE = 'https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv'
const DEAD_ST_PETER =
  'https://soundcloud.com/connorq/psalm-1-st-peter?si=98986aeb26264d1c9429e23554202320'

afterEach(() => {
  cleanup()
})

describe('PlayMiniBar — the recording it plays', () => {
  it('plays the live recording of the same tune when the stored one is dead', async () => {
    const { container } = render(
      <PlayMiniBar
        abc=""
        mounted
        visible
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl={DEAD_WALLACE}
        tuneName="Wallace"
        forceSource="soundcloud"
      />,
    )
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull(), { timeout: 3000 })
    const src = decodeURIComponent(container.querySelector('iframe')!.getAttribute('src') ?? '')
    expect(src).toContain(LIVE_WALLACE)
    expect(src).not.toContain('psalm-4-tune-wallace?')
  })

  it('offers nothing when the recording is gone and there is no replacement', () => {
    const { container } = render(
      <PlayMiniBar
        abc=""
        mounted
        visible
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl={DEAD_ST_PETER}
        tuneName="St. Peter"
        forceSource="soundcloud"
      />,
    )
    expect(container.querySelector('iframe')).toBeNull()
    expect(container.textContent).not.toContain('SoundCloud')
  })

  it('does not open the recording player for a dead URL, but keeps the notation player', () => {
    const { container } = render(
      <PlayMiniBar
        abc={'X:1\nT:Test\nM:4/4\nL:1/4\nK:G\nC2 E2 4G2|]'}
        mounted
        visible
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl={DEAD_ST_PETER}
        tuneName="St. Peter"
        melismaStatus="approved"
      />,
    )
    expect(container.querySelector('iframe')).toBeNull()
  })
})

describe('TuneAudioPlayer — the recording it plays', () => {
  it('falls back to the YouTube recording when the SoundCloud one is gone', () => {
    const { container } = render(
      <TuneAudioPlayer
        soundcloudUrl={DEAD_ST_PETER}
        youtubeUrl="https://youtu.be/rhSWZX74goY"
        tuneName="St. Peter"
      />,
    )
    fireEvent.click(container.querySelector('button')!)
    const src = container.querySelector('iframe')!.getAttribute('src') ?? ''
    expect(src).toContain('youtube.com/embed/rhSWZX74goY')
  })

  it('uses the SoundCloud recording when it can play', () => {
    const { container } = render(
      <TuneAudioPlayer soundcloudUrl={DEAD_WALLACE} youtubeUrl={null} tuneName="Wallace" />,
    )
    fireEvent.click(container.querySelector('button')!)
    const src = decodeURIComponent(container.querySelector('iframe')!.getAttribute('src') ?? '')
    expect(src).toContain(LIVE_WALLACE)
  })

  it('offers nothing at all when there is no recording to play', () => {
    const { container } = render(
      <TuneAudioPlayer soundcloudUrl={DEAD_ST_PETER} youtubeUrl={null} tuneName="St. Peter" />,
    )
    expect(container.querySelector('button')).toBeNull()
  })
})
