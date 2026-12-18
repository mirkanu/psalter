// @vitest-environment jsdom
// Phase 20-02 (Task 2) — PlayMiniBar audio source migration + empty-URL toasts.
//
// Three behaviour contracts:
//   1. Legacy localStorage key `psalter-audio-source === 'abc'` migrates to
//      `psalter.audioLastSelected === 'midi'` and the old key is removed
//      (Pitfall 1: migrate, don't duplicate).
//   2. New localStorage key `psalter.audioLastSelected === 'soundcloud'` is
//      honoured directly — old key untouched.
//   3. (2026-12-15, singing/audio-sources) When the visitor's REMEMBERED
//      source is not on offer for the tune, the bar plays the one that is and
//      says so — and the preference itself is never overwritten by the
//      fallback. A tune that offers no source at all shows no bar and fires
//      no notice.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, cleanup, waitFor, act } from '@testing-library/react'
import { toast } from 'sonner'
import { PlayMiniBar } from '@/components/singing/PlayMiniBar'

vi.mock('sonner', () => ({
  toast: vi.fn(),
  Toaster: () => null,
}))

vi.mock('./AbcAudioControls', () => ({
  AbcAudioControls: () => null,
}))

beforeEach(() => {
  // The toast object is a library export, not a mock; the cast goes through
  // `unknown` because the two shapes genuinely differ (issue #63).
  ;(toast as unknown as ReturnType<typeof vi.fn>).mockClear()
  window.localStorage.clear()
  // The "that source isn't available here" notice is gated on a
  // sessionStorage flag (once per browser session, not once per tune), so
  // the session store is cleared between tests.
  window.sessionStorage.clear()
})

afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('PlayMiniBar — Phase 20-02 audio-source migration (Task 2)', () => {
  it("legacy 'psalter-audio-source' === 'abc' migrates to 'psalter.audioLastSelected' === 'midi' and removes the old key", async () => {
    window.localStorage.setItem('psalter-audio-source', 'abc')
    render(
      <PlayMiniBar
        abc="X:1\nT:test\nK:C\nC|]"
        mounted={true}
        visible={true}
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl="https://soundcloud.com/example/track"
        tuneName="Test"
      />,
    )
    await waitFor(() => {
      expect(window.localStorage.getItem('psalter.audioLastSelected')).toBe('midi')
      expect(window.localStorage.getItem('psalter-audio-source')).toBeNull()
    }, { timeout: 2000 })
  })

  it("'psalter.audioLastSelected' === 'soundcloud' is honoured directly; old key untouched", async () => {
    window.localStorage.setItem('psalter.audioLastSelected', 'soundcloud')
    // Old key also present — should be left alone (the migration only fires
    // when the new key is absent, matching the migrate-not-duplicate contract).
    window.localStorage.setItem('psalter-audio-source', 'abc')
    render(
      <PlayMiniBar
        abc=""
        mounted={true}
        visible={true}
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl="https://soundcloud.com/example/track"
        tuneName="Test"
      />,
    )
    await waitFor(() => {
      expect(window.localStorage.getItem('psalter.audioLastSelected')).toBe('soundcloud')
    }, { timeout: 2000 })
    // Old key is still present (the new key took precedence so migration
    // did not run).
    expect(window.localStorage.getItem('psalter-audio-source')).toBe('abc')
  })
})

describe('PlayMiniBar — the remembered source is not on offer (2026-12-15)', () => {
  it('offers no audio and no notice when the remembered source is the only thing missing', async () => {
    // The visitor remembers the recording; this tune has neither a recording
    // nor an approved digital notation. The rule withholds the source rather
    // than offering it and then reporting it missing — so there is no
    // "not available" notice to fire, and no bar at all.
    window.localStorage.setItem('psalter.audioLastSelected', 'soundcloud')
    const { container } = render(
      <PlayMiniBar
        abc=""  // no ABC at all
        mounted={true}
        visible={true}
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl={null}
        tuneName="Test"
      />,
    )
    await waitFor(() => {
      expect(container.querySelector('[data-play-mini-bar]')).toBeNull()
    }, { timeout: 2000 })
    expect(toast).not.toHaveBeenCalled()
  })

  it('says so when the remembered recording is gone but the piano is on offer', async () => {
    // The visitor remembers the recording; this tune has an APPROVED digital
    // notation (so the piano is on offer) and no recording. The bar plays
    // the piano and says why.
    window.localStorage.setItem('psalter.audioLastSelected', 'soundcloud')
    render(
      <PlayMiniBar
        abc="X:1\nT:test\nK:C\nC|]"
        mounted={true}
        visible={true}
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl={null}
        tuneName="Test"
        melismaStatus="approved"
      />,
    )
    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(
        'Sung recording not available for this tune — playing the piano instead.',
      )
    }, { timeout: 2000 })
  })

  it('says so when the remembered piano is gone but the recording is on offer', async () => {
    // The visitor remembers the piano; this tune's digital notation is NOT
    // approved (so the piano is withheld) and it has a recording.
    window.localStorage.setItem('psalter.audioLastSelected', 'midi')
    render(
      <PlayMiniBar
        abc="X:1\nT:test\nK:C\nC|]"
        mounted={true}
        visible={true}
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl="https://soundcloud.com/example/track"
        tuneName="Test"
        melismaStatus="not_approved"
      />,
    )
    await waitFor(() => {
      expect(toast).toHaveBeenCalledWith(
        'Piano player not available for this tune — playing the sung recording instead.',
      )
    }, { timeout: 2000 })
  })

  it('says it only once per browser session, not once per tune', async () => {
    // A visitor who prefers the piano meets a fallback on EVERY tune whose
    // notation is not approved. One notice per session explains it; the
    // rest are silent.
    window.localStorage.setItem('psalter.audioLastSelected', 'midi')
    const props = {
      abc: 'X:1\nT:test\nK:C\nC|]',
      mounted: true,
      visible: true,
      onCollapse: () => {},
      isPlaying: false,
      onPlayingChange: () => {},
      soundcloudUrl: 'https://soundcloud.com/example/track',
      tuneName: 'Test',
      melismaStatus: 'not_approved',
    }
    render(<PlayMiniBar {...props} />)
    await waitFor(() => {
      expect(toast).toHaveBeenCalledTimes(1)
    }, { timeout: 2000 })
    cleanup()
    // A second tune, same session: no second notice.
    render(<PlayMiniBar {...props} />)
    await waitFor(() => {
      expect(toast).toHaveBeenCalledTimes(1)
    }, { timeout: 2000 })
  })

  it('keeps an explicit preference: the fallback does not overwrite it', async () => {
    window.localStorage.setItem('psalter.audioLastSelected', 'midi')
    render(
      <PlayMiniBar
        abc="X:1\nT:test\nK:C\nC|]"
        mounted={true}
        visible={true}
        onCollapse={() => {}}
        isPlaying={false}
        onPlayingChange={() => {}}
        soundcloudUrl="https://soundcloud.com/example/track"
        tuneName="Test"
        melismaStatus="not_approved"
      />,
    )
    await waitFor(() => {
      expect(toast).toHaveBeenCalled()
    }, { timeout: 2000 })
    // The piano preference survives the fallback to the recording.
    expect(window.localStorage.getItem('psalter.audioLastSelected')).toBe('midi')
  })
})

describe('PlayMiniBar — the one-time hint (2026-12-15)', () => {
  const twoSources = {
    abc: 'X:1\nT:test\nK:C\nC|]',
    mounted: true,
    visible: true,
    onCollapse: () => {},
    isPlaying: false,
    onPlayingChange: () => {},
    soundcloudUrl: 'https://soundcloud.com/example/track',
    tuneName: 'Test',
    melismaStatus: 'approved',
  }

  it('teaches the switch when there is one', async () => {
    render(<PlayMiniBar {...twoSources} />)
    await waitFor(() => {
      expect(document.querySelector('[data-audio-source-tour]')).not.toBeNull()
    }, { timeout: 2000 })
  })

  it('remembers the hint PER SURFACE when it is dismissed', async () => {
    render(<PlayMiniBar {...twoSources} surface="tune" />)
    await waitFor(() => {
      expect(document.querySelector('[data-audio-source-tour]')).not.toBeNull()
    }, { timeout: 2000 })
    const gotIt = Array.from(document.querySelectorAll('button')).find(
      (b) => b.textContent?.trim() === 'Got it',
    )
    expect(gotIt).toBeTruthy()
    gotIt!.click()
    await waitFor(() => {
      expect(window.localStorage.getItem('psalter-player-toured:tune')).toBe('1')
    }, { timeout: 2000 })
    // The sing surface has its own key, so the hint is not consumed there.
    expect(window.localStorage.getItem('psalter-player-toured:sing')).toBeNull()
  })

  it('does not teach a switch that does not exist', async () => {
    // One source only (the recording): there is nothing to switch to.
    render(<PlayMiniBar {...twoSources} abc="" melismaStatus="not_approved" />)
    await waitFor(() => {
      expect(document.querySelector('[data-play-mini-bar]')).not.toBeNull()
    }, { timeout: 2000 })
    expect(document.querySelector('[data-audio-source-tour]')).toBeNull()
  })
})
