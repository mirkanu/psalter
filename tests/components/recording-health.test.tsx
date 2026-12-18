// @vitest-environment jsdom
// #122, #32 — a recording that cannot play.
//
// The behaviour contracts, on the surfaces the visitor actually meets:
//
//   1. A deleted recording is replaced by the congregation's live recording
//      of the same tune, and the player points at that.
//   2. A deleted recording with no replacement is offered as nothing — the
//      player never opens the SoundCloud widget on a URL that cannot play,
//      and the visitor is not offered a recording source they cannot use.
//   3. The legacy view's embed uses the same resolved recording.
import { describe, it, expect, afterEach } from 'vitest'
import React from 'react'
import { render, cleanup, waitFor } from '@testing-library/react'
import { PlayMiniBar } from '@/components/singing/PlayMiniBar'
import { NotationRenderer } from '@/components/notation/NotationRenderer'

const DEAD_WALLACE =
  'https://soundcloud.com/connorq/psalm-4-tune-wallace?si=821d619c683e4576ac5c676b4a527e0c'
const LIVE_WALLACE = 'https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv'
// Kingsfold: the track is gone and the congregation has no recording of
// that tune, so there is nothing to offer.
const DEAD_ELRIG =
  'https://soundcloud.com/connorq/psalm-112-tune-elrig?si=57d1d0a87b334dc2bfa8bde267f10355'
// St. Peter: the track is gone, but a recording of the same tune exists on
// another account, so the player plays that one.
const DEAD_ST_PETER =
  'https://soundcloud.com/connorq/psalm-1-st-peter?si=98986aeb26264d1c9429e23554202320'
const LIVE_ST_PETER = 'https://soundcloud.com/scottishpsalmody/psalm-1-st-peter-1650-sp-cm'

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

  it('plays a recording of the same tune found on another account', async () => {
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
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull(), { timeout: 3000 })
    const src = decodeURIComponent(container.querySelector('iframe')!.getAttribute('src') ?? '')
    expect(src).toContain(LIVE_ST_PETER)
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
        soundcloudUrl={DEAD_ELRIG}
        tuneName="Elrig"
        forceSource="soundcloud"
      />,
    )
    expect(container.querySelector('iframe')).toBeNull()
    expect(container.textContent).not.toContain('SoundCloud')
  })

  it('does not offer a recording source for a recording that cannot play', () => {
    const { container } = render(
      <PlayMiniBar
        abc={'X:1\nT:Test\nM:4/4\nL:1/4\nK:G\nC2 E2 4G2|]'}
        mounted
        visible
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl={DEAD_ELRIG}
        tuneName="Elrig"
        melismaStatus="approved"
      />,
    )
    // The notation player is still offered — the tune's digital notation is
    // approved — but there is no recording to switch to, so no switch.
    expect(container.querySelector('iframe')).toBeNull()
    expect(container.querySelector('[data-audio-source-toggle]')).toBeNull()
  })

  it('offers the switch when the recording can play', () => {
    const { container } = render(
      <PlayMiniBar
        abc={'X:1\nT:Test\nM:4/4\nL:1/4\nK:G\nC2 E2 4G2|]'}
        mounted
        visible
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl={DEAD_WALLACE}
        tuneName="Wallace"
        melismaStatus="approved"
      />,
    )
    expect(container.querySelector('[data-audio-source-toggle]')).not.toBeNull()
  })
})

describe('NotationRenderer — the legacy view embed', () => {
  const base = {
    showLyrics: true,
    lyrics: 'In thy great indignation',
    lyricsStructured: null,
    stanzaMeter: 'CM',
    tuneMeter: 'CM',
    abc: '',
    staffJpgUrl: null,
    solfegeJpgUrl: null,
    soundcloudUrl: null,
    youtubeUrl: null,
    // Props NotationRenderer gained after these fixtures were written
  // (issue #63): the score scan, the tune's own meter, and whether the
  // tune is a double length.
  scoreJpgUrl: null,
  doubleLength: false,
} as const

  it('opens no embed for a recording that cannot play', () => {
    const { container } = render(
      <NotationRenderer {...base} viewMode="legacy" tuneName="Elrig" soundcloudUrl={DEAD_ELRIG} />,
    )
    expect(container.querySelector('[data-legacy-soundcloud]')).toBeNull()
  })

  it('embeds the live recording of the same tune when the stored one is dead', () => {
    const { container } = render(
      <NotationRenderer {...base} viewMode="legacy" tuneName="Wallace" soundcloudUrl={DEAD_WALLACE} />,
    )
    const iframe = container.querySelector('[data-legacy-soundcloud]')
    expect(iframe).not.toBeNull()
    const src = decodeURIComponent(iframe!.getAttribute('src') ?? '')
    expect(src).toContain(LIVE_WALLACE)
  })
})
