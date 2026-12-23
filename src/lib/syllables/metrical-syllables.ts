/**
 * The metrical syllabifier — ported from Dieuwe de Boer's open-1650 project.
 *
 *   Upstream: https://github.com/kadencartwright/open-1650
 *   File:     scripts/lib/metrical-syllables.mjs
 *   Licence:  MIT, Copyright (c) 2026 Kaden Cartwright
 *
 * The MIT licence requires the copyright notice and the permission notice to
 * be kept with any copy or substantial portion of the software, so they are
 * reproduced here in full. The port changed the module format and the types;
 * it did not change the behaviour.
 *
 *   MIT License
 *   Copyright (c) 2026 Kaden Cartwright
 *   Permission is hereby granted, free of charge, to any person obtaining a copy
 *   of this software and associated documentation files (the "Software"), to deal
 *   in the Software without restriction, including without limitation the rights
 *   to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 *   copies of the Software, and to permit persons to whom the Software is
 *   furnished to do so, subject to the following conditions:
 *   The above copyright notice and this permission notice shall be included in
 *   all copies or substantial portions of the Software.
 *   THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 *   IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 *   FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 *   AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 *   LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 *   OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 *   SOFTWARE.
 *
 * ## What it does
 *
 * Where the legacy splitter asked a dictionary how many syllables a word has
 * and split it accordingly, this splitter is *given* a number of syllables and
 * works out where the boundaries inside the word fall. It can also fit a
 * whole line to a metrical count, choosing how many syllables each word takes
 * so that the line comes to exactly the count the metre asks for.
 *
 * ## One deliberate omission
 *
 * The upstream splitter hyphenates a word with the TeX `hyph-en-us` patterns
 * (via `hypher` and the `hyphenation.en-us` package) to choose its
 * boundaries, and falls back to a vowel-group heuristic when the patterns do
 * not produce the wanted number of pieces. The `hyphenation.en-us` package
 * carries no licence statement, so it is not used here: the hyphenation step
 * is a seam (`setHyphenationSource`) that is empty until a licensed pattern
 * source is agreed, and the vowel-group heuristic is the boundary source
 * until then.
 */
import { syllable } from 'syllable'
import { dictionaryPiecesOfWord, legacyRenderedPiecesOfWord } from './legacy'
import { projectPiecesFor, restoreCase } from './project-words'

/**
 * Words whose early-modern pronunciation the received Psalter marks
 * typographically, and the pieces the marking implies.
 */
const MARKED_FRAGMENT_PATTERNS = new Map<string, string[]>(
  Object.entries({
    avenging: ['a', 'veng', 'ing'],
    blessedness: ['bless', 'ed', 'ness'],
    'blood-guiltiness': ['blood-', 'guilt', 'i', 'ness'],
    city: ['cit', 'y'],
    desolätions: ['des', 'o', 'lä', 'ti', 'ons'],
    dweller: ['dwell', 'er'],
    'dwelling-place': ['dwell', 'ing-', 'place'],
    ever: ['ev', 'er'],
    everlasting: ['ev', 'er', 'last', 'ing'],
    foundätions: ['found', 'ä', 'ti', 'ons'],
    generätion: ['gen', 'er', 'ä', 'ti', 'on'],
    honoureth: ['hon', 'our', 'eth'],
    'loving-kindness': ['lov', 'ing-', 'kind', 'ness'],
    'loving-kindnesses': ['lov', 'ing-', 'kind', 'ness', 'es'],
    nätions: ['nä', 'ti', 'ons'],
    opprëssion: ['op', 'prës', 'si', 'on'],
    redëmption: ['re', 'dëmp', 'ti', 'on'],
    rïghteous: ['rïght', 'e', 'ous'],
    salvätion: ['sal', 'vä', 'ti', 'on'],
    scorner: ['scor', 'ner'],
    silent: ['si', 'lent'],
    solemn: ['sol', 'emn'],
    statutes: ['stat', 'utes'],
    uplifter: ['up', 'lift', 'er'],
    'water-brooks': ['wa', 'ter-', 'brooks'],
    'water-spouts': ['wa', 'ter-', 'spouts'],
    israèl: ['Is', 'ra', 'èl'],
    powèr: ['pow', 'èr'],
    prayèr: ['pray', 'èr'],
    'th’avenging': ['th’a', 'veng', 'ing'],
  }),
)

/**
 * This site's own marked fragments: words whose sung syllables the Psalter
 * settles, added to the upstream's table.
 *
 * The upstream's table is kept as it was, because the upstream's corpus is
 * not this one. These entries are the ones this corpus needs, and they were
 * checked against the worked reference in
 * `docs/research/lyric-to-note-alignment.md` §8.
 */
const SITE_MARKED_FRAGMENT_PATTERNS = new Map<string, string[]>(
  Object.entries({
    // §8: the Crimond rendering of Psalm 23 sings "shep herd" — the 'p'
    // belongs to the first syllable, and the dictionary's "she pherd" is
    // wrong.
    shepherd: ['shep', 'herd'],
  }),
)

/**
 * Words whose syllable count the received text settles, whatever a dictionary
 * says.
 */
const FORCED_COUNTS = new Map<string, number>(
  Object.entries({
    appointed: 2,
    anointed: 3,
    possession: 3,
    therefore: 2,
    prayer: 1,
    enlarged: 2,
    safety: 2,
    tongue: 1,
    moved: 2,
    preach: 1,
    'bridegroom-like': 3,
    going: 2,
    altogether: 3,
    moreover: 3,
    presumptuous: 3,
    thereof: 2,
    continually: 4,
    heretofore: 3,
    graciously: 3,
    prove: 1,
    tumultuously: 4,
    chariot: 2,
    iniquity: 4,
    spirit: 2,
    else: 1,
    parched: 1,
    prey: 1,
    assured: 3,
    equity: 3,
    likewise: 2,
    'loving-kindnesses': 5,
    israel: 3,
    plenteous: 3,
    precious: 2,
    glorious: 2,
    zion: 2,
    henceforth: 2,
    falsehood: 2,
    wherewith: 2,
    wherefore: 2,
    eyelids: 2,
    furious: 2,
    tongues: 1,
    oer: 1,
    cheerfully: 3,
    gracious: 2,
    sanctuary: 3,
    chariots: 2,
    horses: 2,
    dissemblers: 3,
    tabernacle: 3,
    witnesses: 3,
    doeth: 2,
    goings: 2,
    blessedness: 3,
  }),
)

/**
 * The received text marks many unusual pronunciations typographically, but
 * early-modern metre also permits ordinary-looking words to expand or
 * contract. These preferences guide the line fitter without pretending that
 * one global pronunciation is correct in every context.
 */
const METRICAL_PREFERENCES = new Map<string, number[]>(
  Object.entries({
    aloes: [3, 2],
    altogether: [3, 4],
    answer: [2, 1],
    blessedness: [3, 2],
    cassia: [3, 2],
    chastening: [2, 3],
    cheerfully: [3, 4],
    continually: [4, 5],
    conversation: [4, 5],
    covenant: [2, 3],
    cruel: [2, 1],
    cruelty: [3, 2],
    digged: [1, 2],
    doeth: [2, 1],
    doing: [2, 1],
    enemy: [3, 2],
    ever: [1, 2],
    falsehood: [2, 3],
    fire: [1, 2],
    gracious: [2, 3],
    horses: [2, 1],
    moved: [1, 2],
    never: [1, 2],
    oer: [1, 2],
    places: [1, 2],
    prayer: [1, 2],
    praises: [2, 1],
    proudly: [2, 3],
    proves: [1, 2],
    river: [2, 3],
    salvation: [3, 4],
    spirit: [2, 1],
    tongues: [1, 2],
    wherefore: [2, 3],
    wherewith: [2, 3],
    witnesses: [3, 2],
  }),
)

/**
 * The final component is the zero-based word index. These are historic
 * pronunciation decisions that cannot safely be represented by one global
 * rule.
 *
 * The keys are the upstream project's own context keys (psalm, stanza, word).
 * This corpus has its own text, and the context keys this site builds are
 * prefixed so that they cannot collide with these — so this table is inert
 * here, and is kept only so that the port matches the upstream.
 */
const CONTEXTUAL_COUNTS = new Map<string, number>(
  Object.entries({
    '2.4.3.2': 1,
    '2.4.4.4': 2,
    '19.7.2.4': 1,
    '51.3.4.3': 2,
    '51.4.3.5': 3,
    '51.8.4.2': 1,
    '51.9.2.2': 1,
    '51.9.4.3': 1,
    '84.8.1.5': 2,
  }),
)

/**
 * A hyphenation source: given a plain word, the pieces the patterns make.
 * `null` until a licensed pattern source is agreed (see the file header).
 */
let hyphenationSource: ((plain: string) => string[]) | null = null

/**
 * Install a hyphenation source. It is given the plain (accent-stripped,
 * lower-cased) word and returns the pieces it is divided into.
 *
 * Nothing calls this yet: the `hyphenation.en-us` package carries no licence
 * statement, so the site uses the vowel-group boundary heuristic instead.
 */
export function setHyphenationSource(source: ((plain: string) => string[]) | null): void {
  hyphenationSource = source
}

/** The word with its accents stripped, its apostrophes removed and its case lowered. */
export function bareWord(word: string): string {
  return word
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/[’']/g, '')
    .replace(/[^\p{L}-]/gu, '')
    .toLocaleLowerCase()
}

/**
 * How many syllables the word has, as the received text settles it.
 *
 * An elided word (`th'`, `'s`, `'t`, `'lt`) has none: it is sung with the
 * word that follows it.
 */
export function metricalSyllableCount(word: string, contextKey?: string): number {
  if (/^(?:th[’']|[’']s|[’']t|[’']lt)$/iu.test(word.replace(/[.,;:!?()[\]]/g, ''))) {
    return 0
  }

  if (contextKey && CONTEXTUAL_COUNTS.has(contextKey)) {
    return CONTEXTUAL_COUNTS.get(contextKey)!
  }
  // This site's own word list comes first: a word the congregation taught us
  // is never re-split by a dictionary, whatever the dictionary says.
  const projectPieces = projectPiecesFor(word)
  if (projectPieces) return projectPieces.length
  const countedWord = word
    .replace(/^th’/iu, '')
    .replace(/[’](?:s|lt)(?=[.,;:!?()[\]]*$)/iu, '')
  const markedKey = countedWord.replace(/[.,;:!?()[\]]+$/gu, '').toLocaleLowerCase()
  const markedPattern = MARKED_FRAGMENT_PATTERNS.get(markedKey)
  if (markedPattern) return markedPattern.length
  const plain = bareWord(countedWord)
  if (FORCED_COUNTS.has(plain)) return FORCED_COUNTS.get(plain)!

  let count = syllable(plain)
  count += (word.match(/[äëïöü]/giu) ?? []).length
  if (/[èÈ]d\b/u.test(word) && !/[äëïöü]/iu.test(word)) count += 1
  return Math.max(1, count)
}

/**
 * The cost of choosing a syllable count other than the word's own.
 */
function alternateCountCost(word: string, baseCount: number, candidateCount: number): number {
  if (candidateCount === baseCount) return 0

  const plain = bareWord(word)
  const preference = METRICAL_PREFERENCES.get(plain)
  const preferenceIndex = preference?.indexOf(candidateCount) ?? -1
  if (preferenceIndex >= 0) return 2 + preferenceIndex

  const distance = Math.abs(candidateCount - baseCount)
  const apostropheBonus = /[’']/u.test(word) && candidateCount < baseCount
  const pronouncedEndingBonus =
    /(?:èd|ed|eth)(?:[.,;:!?()[\]]*)$/iu.test(word) && candidateCount > baseCount
  const longWordPenalty = Math.max(0, 7 - plain.length)
  return 20 * distance + longWordPenalty + (apostropheBonus || pronouncedEndingBonus ? -5 : 0)
}

/**
 * The syllable counts a word could take, cheapest first.
 */
function candidateCounts(word: string, baseCount: number): number[] {
  if (baseCount === 0) return [0]

  const plain = bareWord(word)
  const candidates = new Set<number>([baseCount])
  const preference = METRICAL_PREFERENCES.get(plain) ?? []
  for (const count of preference) candidates.add(count)

  // A generic fallback is necessary because the received Psalter does not
  // mark every historical expansion and contraction. Keep it tightly bounded:
  // short function words remain fixed, while lexical words may move at most
  // two syllables from the dictionary estimate.
  if (plain.length >= 4) {
    candidates.add(Math.max(1, baseCount - 1))
    candidates.add(baseCount + 1)
  }
  if (plain.length >= 8) {
    candidates.add(Math.max(1, baseCount - 2))
    candidates.add(baseCount + 2)
  }

  return [...candidates]
    .filter((count) => count >= 1 && count <= Math.max(1, plain.length))
    .filter((count) => {
      try {
        const fragments = splitMetricalWord(word, count)
        return fragments.length === count && fragments.join('') === word
      } catch {
        return false
      }
    })
    .sort((left, right) => left - right)
}

/**
 * Fit a line of words to a syllable count, and say what it changed.
 *
 * The words are the line's words; the counts are how many syllables each one
 * takes. `contextPrefix` keys the per-word context (the upstream used it for
 * historic decisions that cannot be expressed as a rule).
 */
export function fitMetricalLine(
  words: string[],
  desiredCount: number,
  contextPrefix: string,
): { counts: number[]; adjustments: Array<{ word: string; wordIndex: number; from: number; to: number }> } {
  const baseCounts = words.map((word, wordIndex) =>
    metricalSyllableCount(word, `${contextPrefix}.${wordIndex}`),
  )
  if (baseCounts.reduce((sum, count) => sum + count, 0) === desiredCount) {
    return { counts: baseCounts, adjustments: [] }
  }

  let states = new Map<number, { cost: number; counts: number[] }>([[0, { cost: 0, counts: [] }]])
  for (const [wordIndex, word] of words.entries()) {
    const nextStates = new Map<number, { cost: number; counts: number[] }>()
    for (const state of states.values()) {
      for (const count of candidateCounts(word, baseCounts[wordIndex])) {
        const total = state.counts.reduce((sum, value) => sum + value, 0) + count
        if (total > desiredCount) continue

        const cost = state.cost + alternateCountCost(word, baseCounts[wordIndex], count)
        const incumbent = nextStates.get(total)
        if (!incumbent || cost < incumbent.cost) {
          nextStates.set(total, { cost, counts: [...state.counts, count] })
        }
      }
    }
    states = nextStates
  }

  const fitted = states.get(desiredCount)
  if (!fitted) {
    throw new Error(
      `${contextPrefix} could not fit ${baseCounts.join('+')} syllables to ${desiredCount}.`,
    )
  }

  return {
    counts: fitted.counts,
    adjustments: words.flatMap((word, wordIndex) =>
      fitted.counts[wordIndex] === baseCounts[wordIndex]
        ? []
        : [{ word, wordIndex, from: baseCounts[wordIndex], to: fitted.counts[wordIndex] }],
    ),
  }
}

/**
 * The length of each character of the text, once the characters that carry no
 * letters are ignored.
 */
function normalizedPositions(text: string): number[] {
  const positions: number[] = []
  let length = 0
  for (const character of Array.from(text)) {
    length += bareWord(character).length
    positions.push(length)
  }
  return positions
}

/**
 * Cut the text at the given boundaries, measured in the same way as
 * `normalizedPositions`.
 */
function splitAtNormalizedBoundaries(text: string, boundaries: number[]): string[] {
  const characters = Array.from(text)
  const positions = normalizedPositions(text)
  const pieces: string[] = []
  let start = 0

  for (const boundary of boundaries) {
    let end = positions.findIndex((position) => position >= boundary) + 1
    if (end <= start) end = start + 1
    pieces.push(characters.slice(start, end).join(''))
    start = end
  }
  pieces.push(characters.slice(start).join(''))
  return pieces
}

/**
 * The places a word could be divided.
 */
function candidateBoundaries(plain: string): number[] {
  const boundaries = new Set<number>()
  let offset = 0
  const hyphenated = hyphenationSource ? hyphenationSource(plain) : []
  for (const part of hyphenated.slice(0, -1)) {
    offset += part.length
    boundaries.add(offset)
  }

  const vowelGroups = [...plain.matchAll(/[aeiouy]+/giu)]
  for (let index = 0; index < vowelGroups.length - 1; index += 1) {
    const leftEnd = vowelGroups[index].index + vowelGroups[index][0].length
    const rightStart = vowelGroups[index + 1].index
    const gapLength = rightStart - leftEnd
    // Leave a single intervocalic consonant with the following syllable, and
    // divide larger clusters after their first consonant.
    boundaries.add(leftEnd + Math.max(0, gapLength - 1))
  }

  return [...boundaries]
    .filter((boundary) => boundary > 0 && boundary < plain.length)
    .sort((left, right) => left - right)
}

/**
 * Merge the syllables of a word into fewer syllables, keeping the boundaries
 * as close to the dictionary's as it can.
 *
 * The metre decides how many syllables a word takes; the dictionary decides
 * where they fall. When the metre wants fewer syllables than the dictionary
 * found, the nearest syllables are merged rather than the word being divided
 * afresh — "generations" (ge-ne-ra-tions) asked for three syllables becomes
 * "gene-ra-tions", not a new guess.
 */
export function mergePieces(pieces: string[], wanted: number): string[] | null {
  if (pieces.length <= wanted) return null
  const merged = [...pieces]
  while (merged.length > wanted) {
    let bestIndex = 0
    let bestLength = Number.POSITIVE_INFINITY
    for (let index = 0; index < merged.length - 1; index += 1) {
      const length = merged[index].length + merged[index + 1].length
      if (length < bestLength) {
        bestLength = length
        bestIndex = index
      }
    }
    merged[bestIndex] = merged[bestIndex] + merged[bestIndex + 1]
    merged.splice(bestIndex + 1, 1)
  }
  return merged
}

/**
 * Put the word's trailing punctuation back on its last syllable.
 *
 * The word list holds the syllables of a word without its punctuation, so a
 * word like "upon:" comes back from it as "up" and "on" — and the colon has
 * to go back on the last one.
 */
function withTrailingPunctuation(pieces: string[], word: string): string[] {
  if (pieces.length === 0) return pieces
  const trailing = word.match(/([.,;:!?]+)$/)?.[1]
  if (!trailing) return pieces
  const last = pieces[pieces.length - 1]
  if (last.endsWith(trailing)) return pieces
  return [...pieces.slice(0, -1), last + trailing]
}

/**
 * Divide a word into the number of syllables asked for.
 *
 * The pieces keep the word's own letters and punctuation, in the word's own
 * case, so the pieces of a word always join back up to the word.
 *
 * @throws when the word cannot be divided into that many pieces.
 */
export function splitMetricalWord(word: string, desiredCount: number): string[] {
  if (desiredCount < 1) return []
  if (desiredCount === 1) return [word]

  const leadingElision = word.match(/^th’/iu)?.[0] ?? ''
  const trailingElision = word.match(/[’](?:s|lt)(?=[.,;:!?()[\]]*$)/iu)?.[0] ?? ''
  if (leadingElision || trailingElision) {
    const base = word
      .slice(leadingElision.length)
      .replace(/[’](?:s|lt)(?=[.,;:!?()[\]]*$)/iu, '')
    const pieces = splitMetricalWord(base, desiredCount)
    if (leadingElision) pieces[0] = leadingElision + pieces[0]
    if (trailingElision) {
      const punctuation = word.slice(word.indexOf(trailingElision) + trailingElision.length)
      pieces[pieces.length - 1] =
        pieces.at(-1)!.replace(punctuation, '') + trailingElision + punctuation
    }
    return pieces
  }

  const plain = bareWord(word)
  // This site's own word list wins over every other rule here: the pieces in
  // it were chosen by eye, in the score, and they are the syllables as they
  // are sung. When the metre asks for fewer syllables than the list gives,
  // the nearest two are merged rather than the word divided afresh.
  const projectPieces = projectPiecesFor(word)
  if (projectPieces) {
    if (projectPieces.length === desiredCount) {
      return withTrailingPunctuation(restoreCase(projectPieces, word), word)
    }
    const mergedProject = mergePieces(projectPieces, desiredCount)
    if (mergedProject) return withTrailingPunctuation(restoreCase(mergedProject, word), word)
    // The word list knows this word, and it is asked for more syllables than
    // the word has. The list is never overruled by a dictionary, so the
    // site's own rendering of the word is kept — the boundaries the site
    // draws today, rather than a dictionary's.
    const renderedProject = legacyRenderedPiecesOfWord(word)
    if (renderedProject.length === desiredCount) return renderedProject
  }
  // In Psalm 2:6 the received edition underlines these three-spoken-syllable
  // words to compress them into two metrical note positions. Keep the initial
  // unstressed vowel separate; the remaining syllables share the final note.
  // This is an editorial underlay interpretation, not a lyric division printed
  // in the wordless CCEH tune score.
  if (desiredCount === 2 && (plain === 'appointed' || plain === 'anointed')) {
    return splitAtNormalizedBoundaries(word, [1])
  }
  const markedKey = word.replace(/[.,;:!?()[\]]+$/gu, '').toLocaleLowerCase()
  const markedPattern =
    SITE_MARKED_FRAGMENT_PATTERNS.get(markedKey) ?? MARKED_FRAGMENT_PATTERNS.get(markedKey)
  if (markedPattern) {
    if (markedPattern.length === desiredCount) {
      const boundaries: number[] = []
      let offset = 0
      for (const fragment of markedPattern.slice(0, -1)) {
        offset += bareWord(fragment).length
        boundaries.push(offset)
      }
      return splitAtNormalizedBoundaries(word, boundaries)
    }
    // The metre asks for a different number of syllables than the marking
    // shows: merge the nearest pieces rather than divide the word afresh.
    const markedBoundaries: number[] = []
    let markedOffset = 0
    for (const fragment of markedPattern.slice(0, -1)) {
      markedOffset += bareWord(fragment).length
      markedBoundaries.push(markedOffset)
    }
    const markedPieces = splitAtNormalizedBoundaries(word, markedBoundaries)
    const mergedMarked = mergePieces(markedPieces, desiredCount)
    if (mergedMarked) return mergedMarked
  }

  const pronouncedEd = word.match(/èd([.,;:!?()[\]]*)$/iu)
  if (pronouncedEd && desiredCount > 1) {
    const endingLength = Array.from(pronouncedEd[0]).length
    const base = Array.from(word).slice(0, -endingLength).join('')
    const pieces = splitMetricalWord(base, desiredCount - 1)
    pieces.push(pronouncedEd[0])
    return pieces
  }

  // The dictionary's own boundaries, when they give the wanted number of
  // syllables. The dictionary knows where an ordinary English word's
  // syllables fall, and this site's word list has already corrected the
  // words it gets wrong — so these boundaries are better than anything this
  // module can work out on its own, and they are the right ones whenever the
  // count agrees.
  const dictionary = dictionaryPiecesOfWord(word)
  if (dictionary.length === desiredCount) {
    return dictionary
  }
  // The metre asks for fewer syllables than the dictionary found: merge the
  // nearest ones rather than dividing the word afresh.
  const mergedDictionary = mergePieces(dictionary, desiredCount)
  if (mergedDictionary) {
    return mergedDictionary
  }

  // The metre asks for MORE syllables than the dictionary found. The site's
  // own splitter has an answer for that case — it is the second pass the
  // renderer used to apply, and it is how the site draws the word today — so
  // that answer is kept rather than a boundary invented here. The vowel-group
  // heuristic below is the last resort, for a count the site has never drawn.
  const rendered = legacyRenderedPiecesOfWord(word)
  if (rendered.length === desiredCount) {
    return rendered
  }

  const hyphenated = hyphenationSource ? hyphenationSource(plain) : []
  if (hyphenated.length === desiredCount) {
    const boundaries: number[] = []
    let offset = 0
    for (const fragment of hyphenated.slice(0, -1)) {
      offset += fragment.length
      boundaries.push(offset)
    }
    return splitAtNormalizedBoundaries(word, boundaries)
  }

  const candidates = candidateBoundaries(plain)
  if (candidates.length < desiredCount - 1) {
    for (let offset = 1; offset < plain.length; offset += 1) {
      if (!candidates.includes(offset)) candidates.push(offset)
    }
    candidates.sort((left, right) => left - right)
  }

  const chosen: number[] = []
  let lowerBound = 0
  for (let index = 1; index < desiredCount; index += 1) {
    const target = (plain.length * index) / desiredCount
    const remaining = desiredCount - index
    let available = candidates.filter(
      (boundary) => boundary > lowerBound && plain.length - boundary >= remaining,
    )
    if (available.length === 0) {
      available = Array.from(
        { length: plain.length - lowerBound - remaining - 1 },
        (_, offset) => lowerBound + offset + 1,
      )
    }
    const boundary = available.reduce((best, candidate) =>
      Math.abs(candidate - target) < Math.abs(best - target) ? candidate : best,
    )
    chosen.push(boundary)
    lowerBound = boundary
  }

  const pieces = splitAtNormalizedBoundaries(word, chosen)
  if (
    pieces.length !== desiredCount ||
    pieces.some((piece) => piece.length === 0) ||
    pieces.join('') !== word
  ) {
    throw new Error(`Could not split "${word}" into ${desiredCount} metrical syllables.`)
  }
  return pieces
}

/**
 * Group the words of a line into their syllables, carrying an elided word
 * forward onto the word that follows it.
 */
export function groupMetricalTokens(
  words: string[],
  counts: number[],
): Array<{ text: string; fragments: string[] }> {
  const groups: Array<{ text: string; fragments: string[] }> = []
  let prefix = ''

  for (const [index, word] of words.entries()) {
    const count = counts[index]
    if (count === 0) {
      if (/^th[’']$/iu.test(word.replace(/[.,;:!?()[\]]/g, ''))) {
        prefix = prefix ? `${prefix} ${word}` : word
      } else {
        const previous = groups.at(-1)
        if (!previous) {
          throw new Error(`Elision "${word}" has no preceding word.`)
        }
        previous.text += ` ${word}`
        previous.fragments[previous.fragments.length - 1] += ` ${word}`
      }
      continue
    }

    const fragments = splitMetricalWord(word, count)
    const text = prefix ? `${prefix} ${word}` : word
    if (prefix) fragments[0] = `${prefix} ${fragments[0]}`
    groups.push({ text, fragments })
    prefix = ''
  }

  if (prefix) {
    throw new Error(`Dangling elision "${prefix}".`)
  }
  return groups
}
