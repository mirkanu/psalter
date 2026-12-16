import { describe, it, expect } from 'vitest'
import {
  canonicalRecordingUrl,
  recordedRecordingEntries,
  resolveRecordingUrl,
} from './recording-health'

describe('canonicalRecordingUrl', () => {
  it('drops the query string, the fragment and a trailing slash', () => {
    expect(
      canonicalRecordingUrl('https://soundcloud.com/connorq/psalm-1-st-peter/?si=abc&utm_source=x'),
    ).toBe('https://soundcloud.com/connorq/psalm-1-st-peter')
  })

  it('lowercases the URL', () => {
    expect(canonicalRecordingUrl('https://SoundCloud.com/Connorq/Psalm-1')).toBe(
      'https://soundcloud.com/connorq/psalm-1',
    )
  })

  it('is empty for an empty URL', () => {
    expect(canonicalRecordingUrl('')).toBe('')
  })
})

describe('resolveRecordingUrl', () => {
  it('offers a stored URL that is not recorded as it stands', () => {
    const url = 'https://soundcloud.com/connorq/psalm-23-tune-crimond'
    const resolution = resolveRecordingUrl(url)
    expect(resolution.url).toBe(url)
    expect(resolution.health).toBe('ok')
  })

  it('replaces a dead URL with the live recording of the same tune', () => {
    const resolution = resolveRecordingUrl(
      'https://soundcloud.com/connorq/psalm-4-tune-wallace?si=821d619c683e4576ac5c676b4a527e0c',
    )
    expect(resolution.health).toBe('replaced')
    expect(resolution.url).toBe('https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv')
    expect(resolution.tune).toBe('Wallace')
  })

  it('recognises a re-shared track — the share token does not matter', () => {
    const withToken = resolveRecordingUrl(
      'https://soundcloud.com/connorq/psalm-4-tune-wallace?si=9999&utm_source=clipboard',
    )
    expect(withToken.health).toBe('replaced')
    expect(withToken.url).toBe('https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv')
  })

  it('offers nothing for a dead recording with no replacement', () => {
    const resolution = resolveRecordingUrl(
      'https://soundcloud.com/connorq/psalm-112-tune-elrig?si=57d1d0a87b334dc2bfa8bde267f10355',
    )
    expect(resolution.health).toBe('unusable')
    expect(resolution.url).toBeNull()
    expect(resolution.tune).toBe('Elrig')
  })

  it('replaces a dead recording with one found on another account', () => {
    const resolution = resolveRecordingUrl(
      'https://soundcloud.com/connorq/psalm-1-st-peter?si=98986aeb26264d1c9429e23554202320',
    )
    expect(resolution.health).toBe('replaced')
    expect(resolution.url).toBe('https://soundcloud.com/scottishpsalmody/psalm-1-st-peter-1650-sp-cm')
    expect(resolution.tune).toBe('St. Peter')
  })

  it('offers nothing for a recording of another piece', () => {
    const resolution = resolveRecordingUrl(
      'https://soundcloud.com/dallaschristianadultconcertchoir/the-sands-of-time-are-sinking',
    )
    expect(resolution.health).toBe('unusable')
    expect(resolution.url).toBeNull()
  })

  it('offers nothing when there is no URL at all', () => {
    expect(resolveRecordingUrl(null).health).toBe('none')
    expect(resolveRecordingUrl(undefined).url).toBeNull()
    expect(resolveRecordingUrl('').url).toBeNull()
  })

  it('offers nothing for a URL that is not a URL', () => {
    expect(resolveRecordingUrl('Missing, also from youtube').health).toBe('none')
  })

  it('is idempotent — resolving a replacement changes nothing', () => {
    const once = resolveRecordingUrl('https://soundcloud.com/connorq/psalm-4-tune-wallace')
    const twice = resolveRecordingUrl(once.url)
    expect(twice.url).toBe(once.url)
  })

  it('offers nothing for a URL the player could not play', () => {
    expect(resolveRecordingUrl('https://example.com/recording.mp3').url).toBeNull()
  })
})

describe('recordedRecordingEntries', () => {
  it('records every replacement with a live URL of its own', () => {
    const { replacements } = recordedRecordingEntries()
    expect(replacements.length).toBeGreaterThan(0)
    for (const r of replacements) {
      expect(r.liveUrl).toMatch(/^https:\/\/soundcloud\.com\//)
      expect(r.deadUrl).not.toBe(r.liveUrl)
      expect(r.tune.length).toBeGreaterThan(0)
    }
  })

  it('records every recording found by searching', () => {
    const { found } = recordedRecordingEntries()
    expect(found.length).toBeGreaterThan(0)
    const tunes = new Set<string>()
    for (const f of found) {
      expect(f.url).toMatch(/^https:\/\/soundcloud\.com\//)
      expect(f.tune.length).toBeGreaterThan(0)
      expect(f.note.length).toBeGreaterThan(0)
      // One recording per tune: the repair matches rows by tune name.
      expect(tunes.has(f.tune)).toBe(false)
      tunes.add(f.tune)
    }
  })

  it('records every unusable recording with a reason', () => {
    const { unusable } = recordedRecordingEntries()
    expect(unusable.length).toBeGreaterThan(0)
    for (const u of unusable) {
      expect(u.url).toMatch(/^https:\/\//)
      expect(u.reason.length).toBeGreaterThan(0)
    }
  })
})
