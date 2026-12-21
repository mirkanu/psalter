import { describe, it, expect } from 'vitest'
import {
  MOBILE_HIDDEN_COLUMN_KEYS,
  truncatePsalmIds,
  buildTuneCsv,
  shouldTierRows,
  type TuneRow,
} from './TuneTable'
import { describeTuneUsage, describeTuneUsageShort } from '@/lib/tune-usage-text'

function makeTuneRow(overrides: Partial<TuneRow> = {}): TuneRow {
  return {
    id: 1,
    name: 'Dundee',
    slug: 'dundee',
    meter: 'CM',
    scoreJpgUrl: null,
    inPrcaPsalter: true,
    hasFamousHymn: false,
    famousHymn: null,
    numberIn1979RpPsalter: null,
    numInPrcaPsalter: null,
    moods: [],
    recommendedPsalmIds: [],
    soundcloudUrl: null,
    solfegeJpgUrl: null,
    youtubeUrl: null,
    abcNotation: null,
    abcSatb: null,
    phraseShapeOverride: null,
    doubleLength: false,
    meterVariant: [],
    solfegeOcrText: null,
    weightedHistoricalFrequency: 0,
    staffPages: [],
    solfegePages: [],
    melismaStatus: null,
    ...overrides,
  }
}

describe('MOBILE_HIDDEN_COLUMN_KEYS', () => {
  it('Recording is NOT in the mobile-hidden set', () => {
    expect((MOBILE_HIDDEN_COLUMN_KEYS as readonly string[]).includes('recording')).toBe(false)
  })

  it('the mobile-hidden set is exactly the six opt-in columns', () => {
    expect([...MOBILE_HIDDEN_COLUMN_KEYS].sort()).toEqual([
      'hymn',
      'inPrca',
      'mood',
      'prca',
      'rp',
      'usage',
    ])
  })
})

describe('the usage signal in the tune list (issue #96)', () => {
  it('says how many services sang the tune and how many sets chose it', () => {
    expect(describeTuneUsageShort({ serviceCount: 3, setCount: 1 })).toBe('3 sung · 1 chosen')
  })

  it('shows only the figure there is', () => {
    expect(describeTuneUsageShort({ serviceCount: 2, setCount: 0 })).toBe('2 sung')
    expect(describeTuneUsageShort({ serviceCount: 0, setCount: 4 })).toBe('4 chosen')
  })

  it('shows nothing for a tune nothing has used', () => {
    expect(describeTuneUsageShort({ serviceCount: 0, setCount: 0 })).toBe('—')
  })

  it('agrees with the wording on the tune page', () => {
    expect(describeTuneUsageShort({ serviceCount: 3, setCount: 1 })).toContain('3')
    expect(describeTuneUsage({ serviceCount: 3, setCount: 1 })).toContain('3 recorded services')
  })
})

describe('truncatePsalmIds', () => {
  it('keeps all ids when under the limit', () => {
    expect(truncatePsalmIds([1, 2, 3], 8)).toBe('1, 2, 3')
  })

  it('appends a +N remainder', () => {
    expect(truncatePsalmIds([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 8)).toBe('1, 2, 3, 4, 5, 6, 7, 8 +2')
  })

  it('honours the tighter mobile limit', () => {
    expect(truncatePsalmIds([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3)).toBe('1, 2, 3 +7')
  })

  it('on an empty list returns an empty string', () => {
    expect(truncatePsalmIds([], 8)).toBe('')
  })
})

describe('buildTuneCsv', () => {
  it('(D-11 REGRESSION GUARD) writes the raw SoundCloud destination URL, not an embed URL', () => {
    const row = makeTuneRow({ soundcloudUrl: 'https://soundcloud.com/manuel-kuhs/dundee' })
    const csv = buildTuneCsv([row])
    expect(csv).toContain('https://soundcloud.com/manuel-kuhs/dundee')
    expect(csv).not.toContain('w.soundcloud.com/player')
  })

  it('CSV header row is unchanged', () => {
    expect(buildTuneCsv([]).split('\n')[0]).toBe(
      '"Tune Name","Meter","Recommended Psalms","Psalm Count","Mood","# 1979 RP Psalter","# 1912 PRCA Psalter","Famous Hymn","In PRCA Psalter","SoundCloud"',
    )
  })

  it('escapes embedded double quotes', () => {
    const row = makeTuneRow({ name: 'He said "Hi"' })
    const csv = buildTuneCsv([row])
    expect(csv).toContain('"He said ""Hi"""')
  })
})

describe('shouldTierRows', () => {
  it('is false when tuneTiers is undefined', () => {
    expect(shouldTierRows(undefined)).toBe(false)
  })

  it('is false when tuneTiers is null', () => {
    expect(shouldTierRows(null)).toBe(false)
  })

  it('is false when all tier arrays are empty', () => {
    expect(shouldTierRows({ recommendedTuneIds: [], backupTuneIds: [], historicalTuneIds: [] })).toBe(false)
  })

  it('is true when a backup tune exists', () => {
    expect(shouldTierRows({ recommendedTuneIds: [], backupTuneIds: [7], historicalTuneIds: [] })).toBe(true)
  })

  it('is true when only historical tunes exist', () => {
    expect(shouldTierRows({ recommendedTuneIds: [], backupTuneIds: [], historicalTuneIds: [3] })).toBe(true)
  })

  it('is true when only a recommended tune exists', () => {
    expect(shouldTierRows({ recommendedTuneIds: [5], backupTuneIds: [], historicalTuneIds: [] })).toBe(true)
  })
})
