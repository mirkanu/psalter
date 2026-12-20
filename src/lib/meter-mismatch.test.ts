import { describe, it, expect } from 'vitest'
import { isMeterMismatch } from './meter-mismatch'

describe('isMeterMismatch', () => {
  it('does not call a doubled psalm version and its plain tune a mismatch', () => {
    // Psalm 143 Second Version ("66 66 D") with I Need Thee ("66 66") — issue #249
    expect(isMeterMismatch('66 66 D', '66 66')).toBe(false)
  })

  it('does not call a plain psalm version and its doubled tune a mismatch', () => {
    expect(isMeterMismatch('76 76', '76 76 D')).toBe(false)
  })

  it('does not care about case or surrounding whitespace', () => {
    expect(isMeterMismatch('  cm ', 'CM')).toBe(false)
  })

  it('calls genuinely different metres a mismatch', () => {
    expect(isMeterMismatch('87 87', '66 66 88')).toBe(true)
    expect(isMeterMismatch('CM', 'SM')).toBe(true)
  })

  it('never raises a warning when either meter is missing', () => {
    expect(isMeterMismatch(null, '66 66')).toBe(false)
    expect(isMeterMismatch('66 66 D', null)).toBe(false)
    expect(isMeterMismatch(undefined, undefined)).toBe(false)
    expect(isMeterMismatch('', '  ')).toBe(false)
  })
})
