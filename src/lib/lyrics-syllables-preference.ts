/**
 * The visitor's choice about the syllable split in the lyrics.
 *
 * Off until the visitor asks for it: the words are printed whole, exactly as
 * they are today, and the split is something a visitor turns on in the sing
 * view's settings menu.
 */

/** The key the choice is remembered under, on the visitor's own device. */
export const LYRICS_SYLLABLES_KEY = 'psalter-lyrics-syllables'

/**
 * Whether the visitor wants the syllable split in the lyrics.
 *
 * Off when nothing is stored — the choice is never made for them.
 */
export function readLyricsSyllablesPreference(): boolean {
  if (typeof window === 'undefined') return false
  try {
    return localStorage.getItem(LYRICS_SYLLABLES_KEY) === 'on'
  } catch {
    return false
  }
}

/**
 * Remember the visitor's choice.
 */
export function writeLyricsSyllablesPreference(on: boolean): void {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(LYRICS_SYLLABLES_KEY, on ? 'on' : 'off')
  } catch {
    /* the device does not allow storage — the choice lasts for this visit */
  }
}
