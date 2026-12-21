import { describe, it, expect } from 'vitest'
import {
  resolveAudioSources,
  resolveChosenSource,
  isApprovedMelisma,
  shouldShowTour,
} from './audio-sources'

describe('isApprovedMelisma', () => {
  it('approves only the exact string "approved"', () => {
    expect(isApprovedMelisma('approved')).toBe(true)
    expect(isApprovedMelisma('not_approved')).toBe(false)
    expect(isApprovedMelisma(null)).toBe(false)
    expect(isApprovedMelisma(undefined)).toBe(false)
    expect(isApprovedMelisma('Approved')).toBe(false)
    expect(isApprovedMelisma('approved ')).toBe(false)
    expect(isApprovedMelisma('')).toBe(false)
  })
})

describe('resolveAudioSources', () => {
  it('offers both sources for an approved tune with a recording', () => {
    const r = resolveAudioSources({ hasAbc: true, melismaStatus: 'approved', hasRecording: true })
    expect(r.sources).toEqual(['digital', 'recording'])
    expect(r.canSwitch).toBe(true)
    expect(r.defaultSource).toBe('digital')
  })

  it('withholds the digital source when the notation is not approved', () => {
    const r = resolveAudioSources({ hasAbc: true, melismaStatus: 'not_approved', hasRecording: true })
    expect(r.sources).toEqual(['recording'])
    expect(r.canSwitch).toBe(false)
    expect(r.defaultSource).toBe('recording')
  })

  it('withholds the digital source when there is no melisma decision at all', () => {
    const r = resolveAudioSources({ hasAbc: true, melismaStatus: null, hasRecording: true })
    expect(r.sources).toEqual(['recording'])
    expect(r.canSwitch).toBe(false)
  })

  it('offers the recording source for a tune whose only recording is on a second provider', () => {
    // `hasRecording` means "a recording exists on some provider" — a tune
    // whose only recording is on YouTube offers the recording source exactly
    // as one whose recording is on SoundCloud does.
    const r = resolveAudioSources({ hasAbc: false, melismaStatus: null, hasRecording: true })
    expect(r.sources).toEqual(['recording'])
    expect(r.canSwitch).toBe(false)
    expect(r.defaultSource).toBe('recording')
  })

  it('offers no source at all for a tune with no recording on any provider', () => {
    const r = resolveAudioSources({ hasAbc: false, melismaStatus: null, hasRecording: false })
    expect(r.sources).toEqual([])
    expect(r.canSwitch).toBe(false)
    expect(r.defaultSource).toBeNull()
  })

  it('withholds the digital source for an unknown status', () => {
    const r = resolveAudioSources({ hasAbc: true, melismaStatus: 'maybe', hasRecording: true })
    expect(r.sources).toEqual(['recording'])
  })

  it('offers the recording alone when there is no digital notation', () => {
    const r = resolveAudioSources({ hasAbc: false, melismaStatus: 'approved', hasRecording: true })
    expect(r.sources).toEqual(['recording'])
    expect(r.canSwitch).toBe(false)
  })

  it('offers no audio at all when the tune has neither', () => {
    const r = resolveAudioSources({ hasAbc: false, melismaStatus: null, hasRecording: false })
    expect(r.sources).toEqual([])
    expect(r.canSwitch).toBe(false)
    expect(r.defaultSource).toBe(null)
  })

  it('offers the digital source alone for an approved tune with no recording', () => {
    const r = resolveAudioSources({ hasAbc: true, melismaStatus: 'approved', hasRecording: false })
    expect(r.sources).toEqual(['digital'])
    expect(r.canSwitch).toBe(false)
  })

  it('never offers a switch when only one source exists', () => {
    for (const opts of [
      { hasAbc: true, melismaStatus: 'approved', hasRecording: false },
      { hasAbc: false, melismaStatus: null, hasRecording: true },
      { hasAbc: true, melismaStatus: 'not_approved', hasRecording: true },
    ]) {
      expect(resolveAudioSources(opts).canSwitch).toBe(false)
    }
  })
})

describe('resolveChosenSource', () => {
  const both = resolveAudioSources({ hasAbc: true, melismaStatus: 'approved', hasRecording: true })
  const recordingOnly = resolveAudioSources({ hasAbc: true, melismaStatus: 'not_approved', hasRecording: true })
  const none = resolveAudioSources({ hasAbc: false, melismaStatus: null, hasRecording: false })

  it('honours the remembered choice when it is available', () => {
    expect(resolveChosenSource('recording', both)).toBe('recording')
    expect(resolveChosenSource('digital', both)).toBe('digital')
  })

  it('falls back to the available source when the remembered one is gone', () => {
    expect(resolveChosenSource('digital', recordingOnly)).toBe('recording')
    expect(resolveChosenSource(null, recordingOnly)).toBe('recording')
    expect(resolveChosenSource(undefined, both)).toBe('digital')
  })

  it('is null when there is no source at all', () => {
    expect(resolveChosenSource('digital', none)).toBe(null)
    expect(resolveChosenSource(null, none)).toBe(null)
  })
})

describe('the one-time hint (per surface)', () => {
  function storage(entries: Record<string, string>) {
    return {
      getItem: (key: string) => (key in entries ? entries[key] : null),
    }
  }

  it('shows the hint on a surface that has never seen it', () => {
    expect(shouldShowTour(storage({}), 'sing', true)).toBe(true)
    expect(shouldShowTour(storage({}), 'tune', true)).toBe(true)
  })

  it('does not show it twice on the same surface', () => {
    const s = storage({ 'psalter-player-toured:sing': '1' })
    expect(shouldShowTour(s, 'sing', true)).toBe(false)
  })

  it('shows it on the sing surface even after the tune surface saw it', () => {
    const s = storage({ 'psalter-player-toured:tune': '1' })
    expect(shouldShowTour(s, 'sing', true)).toBe(true)
    expect(shouldShowTour(s, 'tune', true)).toBe(false)
  })

  it('honours the legacy GLOBAL key on the tune surface only', () => {
    const s = storage({ 'psalter-player-toured': '1' })
    expect(shouldShowTour(s, 'tune', true)).toBe(false)
    expect(shouldShowTour(s, 'sing', true)).toBe(true)
  })

  it('never shows the hint when there is no switch to teach', () => {
    expect(shouldShowTour(storage({}), 'sing', false)).toBe(false)
    expect(shouldShowTour(storage({}), 'tune', false)).toBe(false)
  })

  it('shows the hint when storage throws rather than breaking the player', () => {
    const broken = {
      getItem() {
        throw new Error('storage disabled')
      },
    }
    expect(shouldShowTour(broken, 'sing', true)).toBe(true)
  })
})
