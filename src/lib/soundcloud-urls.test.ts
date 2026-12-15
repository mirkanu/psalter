import { describe, it, expect } from 'vitest'
import { soundcloudTitleMatches } from './soundcloud-urls'

/**
 * The matcher decides whether a recording is of the tune it is filed under.
 *
 * A false NEGATIVE sends a visitor to somebody else's recording, so the
 * awkward spellings below have to match; a false POSITIVE is caught by a
 * human reading the audit, so the strictness cases below have to fail.
 */
describe('soundcloudTitleMatches', () => {
  it('matches the congregation\'s own naming', () => {
    expect(soundcloudTitleMatches('Crimond', 'Psalm 23 (Tune: Crimond) by ThePsalmsSung.org')).toBe(true)
    expect(soundcloudTitleMatches('St. Magnus', 'Psalm 48 (Tune: St Magnus)')).toBe(true)
    expect(soundcloudTitleMatches('St. Bernard', 'Psalm 17 (Tune: St Bernard)')).toBe(true)
  })

  it('matches a title with no "Tune:" field', () => {
    expect(soundcloudTitleMatches('Crimond', 'Psalm 23 - Crimond by Chris Rice')).toBe(true)
    expect(soundcloudTitleMatches('Old 44th', 'Psalm19 - 7through14 - Old44th by Chris Rice')).toBe(true)
  })

  it('matches a spelling variant of the name', () => {
    expect(soundcloudTitleMatches('Ellacomb', 'Psalm99 - Ellacombe by Chris Rice')).toBe(true)
    expect(soundcloudTitleMatches('Cheshire (LRF??)', 'Psalm 13 - Chesire [1650 SP] (CM) by ScottishPsalmody')).toBe(true)
    expect(soundcloudTitleMatches('Kredron (EPC chant?)', 'Psalm 42 v1-5 (Tune: Kedron) by ThePsalmsSung.org')).toBe(true)
  })

  it('matches an accent folded away', () => {
    expect(soundcloudTitleMatches('Gräfenberg', 'Psalm 15 (Tune: Grafenberg-smv) by ThePsalmsSung.org')).toBe(true)
  })

  it('matches a number spelled out', () => {
    expect(soundcloudTitleMatches('Old 100th', 'Psalm 100 (Tune: Old Hundredth)')).toBe(true)
    expect(soundcloudTitleMatches('Old 124th', 'Psalm 124 (Tune: Old One Hundred and Twenty Fourth)')).toBe(true)
  })

  it('ignores the parts of a name that are not the name', () => {
    expect(soundcloudTitleMatches('Desert DONT SING', 'Psalm98 - 1through4 - Desert by Chris Rice')).toBe(true)
    expect(soundcloudTitleMatches('Rockingham', 'Psalm 25 v4-13 (Tune: Rockingham / Communion)')).toBe(true)
  })

  it('does not match a recording of another piece', () => {
    expect(
      soundcloudTitleMatches('Rutherford', 'The Sands of Time Are Sinking by Dallas Christian Adult Concert Choir'),
    ).toBe(false)
    expect(soundcloudTitleMatches('New Britain', 'Amazing Grace (A Capella Cover) by Piya Podder')).toBe(false)
  })

  it('matches a short name that is a word of the title', () => {
    expect(soundcloudTitleMatches('Erin', 'Psalm130 - Erin by Chris Rice')).toBe(true)
    expect(
      soundcloudTitleMatches('Eden (NB 1st note 2nd line!)', 'Psalm 115 v 1-11 - Eden [1650 SP] (CM) by ScottishPsalmody'),
    ).toBe(true)
  })

  it('does not let a short name match inside an unrelated one', () => {
    expect(soundcloudTitleMatches('Eden', 'Psalm 30 (Tune: Sweden)')).toBe(false)
    expect(soundcloudTitleMatches('Rest', 'Psalm 24 (Tune: Forest)')).toBe(false)
  })

  it('does not match a different numbered tune', () => {
    expect(soundcloudTitleMatches('Old 100th', 'Psalm 124 (Tune: Old 124th)')).toBe(false)
    expect(soundcloudTitleMatches('Old 124th', 'Psalm 134 (Tune: Old 134th)')).toBe(false)
  })

  it('matches when the title names the tune as part of a longer name', () => {
    expect(soundcloudTitleMatches('Duke Street', 'Psalm 102 (Tune: Duke Street)')).toBe(true)
    expect(soundcloudTitleMatches('Duke Street', 'Psalm 102 (Tune: Duke Street and Verse)')).toBe(true)
  })

  it('is true for a tune with no name to compare', () => {
    expect(soundcloudTitleMatches('', 'Psalm 23 (Tune: Crimond)')).toBe(true)
  })
})
