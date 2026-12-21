import { describe, it, expect } from 'vitest'
import {
  canonicalRecordingKey,
  providerForUrl,
  recordingSourceFor,
  resolveRecordingSources,
  resolveYoutubeSource,
} from './recording-providers'

const SOUNDCLOUD = 'https://soundcloud.com/scottishpsalmody/psalm-85-ebenezer-sing-psalms'
const YOUTUBE = 'https://youtu.be/48H1SaT4Q8s?si=6md7Zpqzx4O_AlRr'

describe('providerForUrl', () => {
  it('recognises the two providers the site holds recordings on', () => {
    expect(providerForUrl(SOUNDCLOUD)).toBe('soundcloud')
    expect(providerForUrl(YOUTUBE)).toBe('youtube')
    expect(providerForUrl('https://www.youtube.com/watch?v=FLQX-TNRjvg')).toBe('youtube')
  })

  it('refuses an address that is on neither', () => {
    expect(providerForUrl('https://hymnary.org/media/fetch/179495')).toBeNull()
    expect(providerForUrl('https://photos.app.goo.gl/7X7qE7CKnvXDt1EL6')).toBeNull()
    expect(providerForUrl(null)).toBeNull()
    expect(providerForUrl('')).toBeNull()
  })
})

describe('resolveYoutubeSource', () => {
  it('offers a YouTube address that is a video', () => {
    const source = resolveYoutubeSource(YOUTUBE)
    expect(source?.provider).toBe('youtube')
    expect(source?.embedUrl).toBe('https://www.youtube.com/embed/48H1SaT4Q8s')
  })

  it('offers nothing for an address that is not a YouTube link', () => {
    expect(resolveYoutubeSource('https://hymnary.org/media/fetch/179495')).toBeNull()
    expect(resolveYoutubeSource('https://www.hymnal.net/en/hymn/h/371')).toBeNull()
    expect(resolveYoutubeSource(null)).toBeNull()
  })

  it('offers nothing for an address the repository records as not a recording', () => {
    // The four duplicates of a tune's own SoundCloud recording, held in the
    // YouTube column, and the one address that names another tune.
    expect(resolveYoutubeSource('https://soundcloud.com/connorq/psalm-89-tune-bishopthorpe')).toBeNull()
    expect(resolveYoutubeSource('https://soundcloud.com/connorq/psalm-15-tune-grafenberg-smv')).toBeNull()
    expect(resolveYoutubeSource('https://soundcloud.com/connorq/psalm-34-tune-perfect-way-1')).toBeNull()
    expect(resolveYoutubeSource('https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv')).toBeNull()
    expect(resolveYoutubeSource('https://soundcloud.com/connorq/psalm-1-tune-arlington')).toBeNull()
  })
})

describe('resolveRecordingSources', () => {
  it('offers the SoundCloud recording first and the YouTube one second', () => {
    const sources = resolveRecordingSources({ soundcloudUrl: SOUNDCLOUD, youtubeUrl: YOUTUBE })
    expect(sources.map((s) => s.provider)).toEqual(['soundcloud', 'youtube'])
    expect(sources[0].url).toBe(SOUNDCLOUD)
    expect(sources[0].embedUrl).toBeNull()
  })

  it('offers the SoundCloud recording alone when the tune holds no YouTube one', () => {
    const sources = resolveRecordingSources({ soundcloudUrl: SOUNDCLOUD, youtubeUrl: null })
    expect(sources.map((s) => s.provider)).toEqual(['soundcloud'])
  })

  it('offers the YouTube recording alone when the tune holds no SoundCloud one', () => {
    const sources = resolveRecordingSources({ soundcloudUrl: null, youtubeUrl: YOUTUBE })
    expect(sources.map((s) => s.provider)).toEqual(['youtube'])
  })

  it('offers nothing for a tune with no recording on any provider', () => {
    expect(resolveRecordingSources({ soundcloudUrl: null, youtubeUrl: null })).toEqual([])
  })

  it('applies the repository record to the SoundCloud address', () => {
    const sources = resolveRecordingSources({
      soundcloudUrl: 'https://soundcloud.com/connorq/psalm-4-tune-wallace',
      youtubeUrl: null,
    })
    expect(sources[0].url).toBe('https://soundcloud.com/connorq/psalm-4-v8-tune-wallace-smv')
  })
})

describe('recordingSourceFor', () => {
  it('finds the recording on a provider', () => {
    const sources = resolveRecordingSources({ soundcloudUrl: SOUNDCLOUD, youtubeUrl: YOUTUBE })
    expect(recordingSourceFor(sources, 'soundcloud')?.url).toBe(SOUNDCLOUD)
    expect(recordingSourceFor(sources, 'youtube')?.embedUrl).toBe(
      'https://www.youtube.com/embed/48H1SaT4Q8s',
    )
  })

  it('returns null for a provider the tune holds nothing on', () => {
    const sources = resolveRecordingSources({ soundcloudUrl: SOUNDCLOUD, youtubeUrl: null })
    expect(recordingSourceFor(sources, 'youtube')).toBeNull()
  })
})

describe('canonicalRecordingKey', () => {
  it('collapses the ways of writing the same SoundCloud track', () => {
    expect(canonicalRecordingKey('soundcloud', SOUNDCLOUD)).toBe(
      canonicalRecordingKey('soundcloud', `${SOUNDCLOUD}?si=abc&utm_source=clipboard`),
    )
  })

  it('collapses the ways of writing the same YouTube video', () => {
    expect(canonicalRecordingKey('youtube', YOUTUBE)).toBe('youtube:48H1SaT4Q8s')
    expect(canonicalRecordingKey('youtube', 'https://www.youtube.com/watch?v=48H1SaT4Q8s')).toBe(
      'youtube:48H1SaT4Q8s',
    )
  })

  it('keeps the case of a YouTube video id, which is part of it', () => {
    expect(canonicalRecordingKey('youtube', 'https://youtu.be/48H1SaT4Q8s')).not.toBe(
      canonicalRecordingKey('youtube', 'https://youtu.be/48h1sa4q8s'),
    )
  })
})
