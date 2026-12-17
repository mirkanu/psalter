import { describe, it, expect } from 'vitest'
import {
  hasTuneAbc,
  hasTuneImages,
  hasAnyTuneMedia,
  initialPlayerTab,
  tuneAudioSources,
  buildSoundcloudEmbedSrc,
} from './TuneRowInlinePlayer'

describe('hasTuneAbc', () => {
  it('is true when abcNotation is present', () => {
    expect(hasTuneAbc({ abcNotation: 'X:1\nK:C\nCDEF|', abcSatb: null })).toBe(true)
  })

  it('is true when only abcSatb is present', () => {
    expect(hasTuneAbc({ abcNotation: null, abcSatb: 'X:1...' })).toBe(true)
  })

  it('is false for null/empty/whitespace-only ABC', () => {
    expect(hasTuneAbc({ abcNotation: '   ', abcSatb: null })).toBe(false)
  })
})

describe('hasTuneImages', () => {
  it('is true when either page array is non-empty', () => {
    expect(hasTuneImages({ staffPages: ['/a.jpg'], solfegePages: [] })).toBe(true)
  })
})

describe('a recording that cannot play (#122, #32)', () => {
  // Elrig: the track is gone and no recording of that tune exists.
  const DEAD = 'https://soundcloud.com/connorq/psalm-112-tune-elrig?si=57d1d0a87b334dc2bfa8bde267f10355'

  it('does not open the recording tab for a recording that cannot play', () => {
    expect(initialPlayerTab({ soundcloudUrl: DEAD })).toBe('abc')
  })

  it('opens the recording tab for a recording of the same tune found on another account', () => {
    expect(
      initialPlayerTab({ soundcloudUrl: 'https://soundcloud.com/connorq/psalm-1-st-peter' }),
    ).toBe('recording')
  })

  it('opens the recording tab for the live recording of the same tune', () => {
    expect(initialPlayerTab({ soundcloudUrl: 'https://soundcloud.com/connorq/psalm-4-tune-wallace' })).toBe(
      'recording',
    )
  })

  it('still counts a tune with only a recording as having media', () => {
    expect(
      hasAnyTuneMedia({
        abcNotation: null,
        abcSatb: null,
        staffPages: [],
        solfegePages: [],
        soundcloudUrl: 'https://soundcloud.com/connorq/psalm-23-tune-crimond',
      }),
    ).toBe(true)
  })
})

describe('hasAnyTuneMedia', () => {
  it('is false when there is no recording, no ABC and no images', () => {
    expect(
      hasAnyTuneMedia({
        abcNotation: null,
        abcSatb: null,
        staffPages: [],
        solfegePages: [],
        soundcloudUrl: null,
      }),
    ).toBe(false)
  })

  it('is true when only a soundcloudUrl exists', () => {
    expect(
      hasAnyTuneMedia({
        abcNotation: null,
        abcSatb: null,
        staffPages: [],
        solfegePages: [],
        soundcloudUrl: 'https://soundcloud.com/manuel-kuhs/dundee',
      }),
    ).toBe(true)
  })
})

describe('initialPlayerTab', () => {
  it("prefers 'recording' when a soundcloudUrl exists", () => {
    expect(initialPlayerTab({ soundcloudUrl: 'https://soundcloud.com/manuel-kuhs/dundee' })).toBe('recording')
  })

  it("falls back to 'abc' when there is no recording", () => {
    expect(initialPlayerTab({ soundcloudUrl: null })).toBe('abc')
  })
})

describe('buildSoundcloudEmbedSrc', () => {
  it('percent-encodes the destination URL', () => {
    const src = buildSoundcloudEmbedSrc('https://soundcloud.com/manuel-kuhs/sets/a b')
    expect(src).toContain('url=https%3A%2F%2Fsoundcloud.com%2Fmanuel-kuhs%2Fsets%2Fa%20b')
  })

  it('includes the locked widget params', () => {
    const src = buildSoundcloudEmbedSrc('https://soundcloud.com/manuel-kuhs/dundee')
    expect(src).toContain('auto_play=true')
    expect(src).toContain('hide_related=true')
    expect(src).toContain('show_comments=false')
    expect(src).toContain('show_user=false')
    expect(src).toContain('show_reposts=false')
    expect(src.startsWith('https://w.soundcloud.com/player/?url=')).toBe(true)
  })

  it('(D-11 GUARD) is pure — it does not mutate its input object', () => {
    const input = { soundcloudUrl: 'https://soundcloud.com/manuel-kuhs/dundee' }
    const before = { ...input }
    const result = buildSoundcloudEmbedSrc(input.soundcloudUrl)
    expect(input).toEqual(before)
    expect((input as Record<string, unknown>).embedSrc).toBeUndefined()
    expect(typeof result).toBe('string')
  })
})


describe('the tunes list offers the audio the site offers (2026-12-17)', () => {
  const ABC = 'X:1\nK:C\nCDEF|'
  const RECORDING = 'https://soundcloud.com/connorq/psalm-23-tune-crimond'

  it('offers no digital audio for a tune whose notation is not approved', () => {
    const sources = tuneAudioSources({
      abcNotation: ABC,
      abcSatb: null,
      staffPages: [],
      solfegePages: [],
      soundcloudUrl: null,
      melismaStatus: 'not_approved',
    })
    expect(sources.sources).toEqual([])
  })

  it('offers no digital audio for a tune with no decision at all', () => {
    const sources = tuneAudioSources({
      abcNotation: ABC,
      abcSatb: null,
      staffPages: [],
      solfegePages: [],
      soundcloudUrl: null,
      melismaStatus: null,
    })
    expect(sources.sources).toEqual([])
  })

  it('offers the digital audio of a tune whose notation is approved', () => {
    const sources = tuneAudioSources({
      abcNotation: ABC,
      abcSatb: null,
      staffPages: [],
      solfegePages: [],
      soundcloudUrl: null,
      melismaStatus: 'approved',
    })
    expect(sources.sources).toEqual(['digital'])
    expect(sources.canSwitch).toBe(false)
  })

  it('offers the recording of a tune whose notation is not approved', () => {
    const sources = tuneAudioSources({
      abcNotation: ABC,
      abcSatb: null,
      staffPages: [],
      solfegePages: [],
      soundcloudUrl: RECORDING,
      melismaStatus: 'not_approved',
    })
    expect(sources.sources).toEqual(['recording'])
    expect(sources.canSwitch).toBe(false)
  })

  it('offers both, and the switch, where the notation is approved and a recording exists', () => {
    const sources = tuneAudioSources({
      abcNotation: ABC,
      abcSatb: null,
      staffPages: [],
      solfegePages: [],
      soundcloudUrl: RECORDING,
      melismaStatus: 'approved',
    })
    expect(sources.sources).toEqual(['digital', 'recording'])
    expect(sources.canSwitch).toBe(true)
  })

  it('offers a player only where there is something to play', () => {
    const base = { abcNotation: ABC, abcSatb: null, staffPages: [], solfegePages: [] }
    // Webb: digital notation, no decision, no recording.
    expect(hasAnyTuneMedia({ ...base, soundcloudUrl: null, melismaStatus: null })).toBe(false)
    // The same tune, approved.
    expect(hasAnyTuneMedia({ ...base, soundcloudUrl: null, melismaStatus: 'approved' })).toBe(true)
    // A recording alone is enough.
    expect(hasAnyTuneMedia({ ...base, soundcloudUrl: RECORDING, melismaStatus: null })).toBe(true)
  })

  it('opens the recording tab where a recording is on offer', () => {
    expect(
      initialPlayerTab({
        abcNotation: ABC,
        abcSatb: null,
        staffPages: [],
        solfegePages: [],
        soundcloudUrl: RECORDING,
        melismaStatus: 'not_approved',
      }),
    ).toBe('recording')
  })
})
