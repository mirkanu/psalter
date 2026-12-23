// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import {
  LYRICS_SYLLABLES_KEY,
  readLyricsSyllablesPreference,
  writeLyricsSyllablesPreference,
} from './lyrics-syllables-preference'

describe('the syllable split preference', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('is off until the visitor asks for it', () => {
    expect(readLyricsSyllablesPreference()).toBe(false)
  })

  it('remembers the choice on the visitor\'s own device', () => {
    writeLyricsSyllablesPreference(true)
    expect(readLyricsSyllablesPreference()).toBe(true)
    expect(localStorage.getItem(LYRICS_SYLLABLES_KEY)).toBe('on')
  })

  it('remembers the choice being turned off again', () => {
    writeLyricsSyllablesPreference(true)
    writeLyricsSyllablesPreference(false)
    expect(readLyricsSyllablesPreference()).toBe(false)
    expect(localStorage.getItem(LYRICS_SYLLABLES_KEY)).toBe('off')
  })
})
