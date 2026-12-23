/**
 * The site's own word list: the words whose sung syllables were corrected by
 * hand.
 *
 * Every entry is a defect that was found by eye — a word the dictionary
 * segmenter split wrongly, seen in the score and fixed here. The pieces are
 * the syllables as they are sung.
 *
 * The table is shared: the legacy splitter uses it for the syllable count,
 * and the ported metrical splitter uses it for both the count and the
 * boundaries, so that a word the congregation taught us is never re-split by
 * a dictionary.
 */

/**
 * Manual syllable overrides for archaic Scottish Psalter vocabulary that the
 * `nlp-syllables` library gets wrong. Keyed by lowercase word (no punctuation).
 *
 * Each value is an array of syllable strings. The `syllabifyForAbc` function
 * checks this map before invoking the NLP library, applying the correct count
 * for words the automatic segmenter mis-handles (e.g. "tongues" → 2,
 * "righteous" → 4, "prayer" → 1 — all wrong).
 *
 * Add entries here whenever a visual alignment bug is traced to a syllable
 * count mismatch on a specific word.
 */
export const PSALM_SYLLABLE_OVERRIDES: Record<string, string[]> = {
  // Scottish Psalter elided forms — count as 0 syllables (no note of their own).
  // "th'" before a vowel-initial word (Almighty, eternal, etc.) is elided in singing.
  "th'": [],
  // NLP over-splits single-syllable words ending in -ce/-te/-re (silent-e pattern).
  // These cause the last syllable to be dropped from 8-note phrases when the
  // phrase gets 9 tokens instead of 8.
  place: ['place'],
  grace: ['grace'],
  face: ['face'],
  race: ['race'],
  space: ['space'],
  trace: ['trace'],
  waste: ['waste'],
  taste: ['taste'],
  haste: ['haste'],
  paste: ['paste'],
  snare: ['snare'],
  bare: ['bare'],
  care: ['care'],
  dare: ['dare'],
  fare: ['fare'],
  hare: ['hare'],
  mare: ['mare'],
  rare: ['rare'],
  share: ['share'],
  spare: ['spare'],
  stare: ['stare'],
  square: ['square'],
  // NLP gives pestilence 4 syllables (pes-ti-len-ce); correct = 3 (pes-ti-lence)
  pestilence: ['pes', 'ti', 'lence'],
  // NLP under-splits common words (gives 1 syllable; correct = 2)
  under: ['un', 'der'],
  only: ['on', 'ly'],
  upon: ['up', 'on'],
  over: ['o', 'ver'],
  therein: ['there', 'in'],
  // NLP gives deliver 2 syllables (de-liver); correct = 3 (de-li-ver)
  deliver: ['de', 'li', 'ver'],
  deliverance: ['de', 'li', 'ver', 'ance'],
  // NLP gives assuredly 3 syllables; correct singing = 4 (as-sur-ed-ly)
  assuredly: ['as', 'sur', 'ed', 'ly'],
  // NLP splits "praise/raise" as "prai-se / rai-se" (2 syl); correct singing = 1.
  // These are the single biggest source of CM/SM/LM count mismatches in the
  // Scottish Psalter because praise-words appear in every doxology and Ps 150.
  praise: ['praise'],
  praises: ['praises'],
  praised: ['praised'],
  raise: ['raise'],
  raises: ['raises'],
  raised: ['raised'],
  // prayer: NLP gives 1 syllable; traditional singing = 2 (pray-er)
  prayer: ['pray', 'er'],
  prayers: ['pray', 'ers'],
  // tongues: NLP splits as ton-gues (2); correct = 1
  tongues: ['tongues'],
  // enemy / enemies: NLP gives ene-my (2); correct = 3 (en-e-my)
  enemy: ['en', 'e', 'my'],
  enemies: ['en', 'e', 'mies'],
  // iniquity: NLP gives i-ni-qu-i-ty (5); correct = 4 (in-iq-ui-ty)
  iniquity: ['in', 'iq', 'ui', 'ty'],
  iniquities: ['in', 'iq', 'ui', 'ties'],
  // righteous: NLP gives rig-hte-o-us (4); correct = 2 (righ-teous)
  righteous: ['righ', 'teous'],
  righteousness: ['righ', 'teous', 'ness'],
  unrighteous: ['un', 'righ', 'teous'],
  unrighteousness: ['un', 'righ', 'teous', 'ness'],
  // majesty: NLP gives majes-ty (2); correct = 3 (maj-es-ty)
  majesty: ['maj', 'es', 'ty'],
  // Archaic -eth verb forms: NLP gives 1 syllable; correct singing = 2 (verb-eth)
  beareth: ['bear', 'eth'],
  causeth: ['cause', 'eth'],
  cometh: ['come', 'eth'],
  doeth: ['do', 'eth'],
  fadeth: ['fade', 'eth'],
  faileth: ['fail', 'eth'],
  giveth: ['give', 'eth'],
  goeth: ['go', 'eth'],
  hateth: ['hate', 'eth'],
  healeth: ['heal', 'eth'],
  heareth: ['hear', 'eth'],
  hideth: ['hide', 'eth'],
  keepeth: ['keep', 'eth'],
  layeth: ['lay', 'eth'],
  leadeth: ['lead', 'eth'],
  liveth: ['live', 'eth'],
  looketh: ['look', 'eth'],
  maketh: ['make', 'eth'],
  raiseth: ['raise', 'eth'],
  ruleth: ['rule', 'eth'],
  seeketh: ['seek', 'eth'],
  shineth: ['shine', 'eth'],
  taketh: ['take', 'eth'],
  useth: ['use', 'eth'],
  waxeth: ['wax', 'eth'],
}

/**
 * The key a word is looked up under: its lower case, without the trailing
 * punctuation that is re-attached after the split.
 */
export function wordKey(word: string): string {
  const trailing = word.match(/([.,;:!?]+)$/)
  return (trailing ? word.slice(0, word.length - trailing[1].length) : word).toLowerCase()
}

/**
 * The sung syllables of a word, as this site's word list gives them, or `null`
 * when the word is not in the list.
 */
export function projectPiecesFor(word: string): string[] | null {
  const pieces = PSALM_SYLLABLE_OVERRIDES[wordKey(word)]
  return pieces ? [...pieces] : null
}

/**
 * Put the word's own capitalisation back onto its syllables.
 *
 * The pieces carry the same letters, in the same order, as the word; only the
 * case may differ, because the word list is written in lower case. The walk
 * is in parallel over the letters, so a word whose pieces do not match its
 * letters is left alone rather than mangled.
 */
export function restoreCase(pieces: string[], word: string): string[] {
  const source = Array.from(word)
  let sourceIndex = 0
  return pieces.map((piece) => {
    let out = ''
    for (const character of Array.from(piece)) {
      if (!/[a-z]/i.test(character)) {
        out += character
        continue
      }
      while (sourceIndex < source.length && !/[a-z]/i.test(source[sourceIndex])) {
        sourceIndex += 1
      }
      if (sourceIndex >= source.length) {
        out += character
        continue
      }
      const sourceCharacter = source[sourceIndex]
      sourceIndex += 1
      out += sourceCharacter === sourceCharacter.toUpperCase() ? character.toUpperCase() : character.toLowerCase()
    }
    return out
  })
}
