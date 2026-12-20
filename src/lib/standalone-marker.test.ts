import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { STANDALONE_MARKER_SCRIPT } from './standalone-marker'

const globalsCss = readFileSync(
  join(process.cwd(), 'src/app/globals.css'),
  'utf8',
)

describe('the reserved top space', () => {
  it('declares the inset and the gap as custom properties', () => {
    expect(globalsCss).toContain('--psalter-top-inset')
    expect(globalsCss).toContain('--psalter-top-gap')
  })

  it('reserves nothing extra outside the installed app', () => {
    expect(globalsCss).toMatch(/--psalter-top-inset:\s*env\(safe-area-inset-top,\s*0px\)/)
    expect(globalsCss).toMatch(/--psalter-top-gap:\s*0px/)
  })

  it('guarantees a status bar band and a gap in the installed app', () => {
    // Both the media query (a browser where the marker script does not run)
    // and the attribute rule (the marker script) must carry the guarantee.
    const guarantees = globalsCss.match(
      /--psalter-top-inset:\s*max\(env\(safe-area-inset-top,\s*0px\),\s*47px\)/g,
    )
    expect(guarantees).not.toBeNull()
    expect(guarantees!.length).toBeGreaterThanOrEqual(2)
    const gaps = globalsCss.match(/--psalter-top-gap:\s*8px/g)
    expect(gaps).not.toBeNull()
    expect(gaps!.length).toBeGreaterThanOrEqual(2)
  })

  it('gives the site header its padding from the reserved value', () => {
    expect(globalsCss).toContain('padding-top: calc(var(--psalter-top-inset) + var(--psalter-top-gap))')
  })
})

describe('the standalone marker', () => {
  it('checks both ways of being standalone', () => {
    expect(STANDALONE_MARKER_SCRIPT).toContain('navigator.standalone')
    expect(STANDALONE_MARKER_SCRIPT).toContain('(display-mode: standalone)')
  })

  it('marks the document, so the reserved space applies before the first paint', () => {
    expect(STANDALONE_MARKER_SCRIPT).toContain("setAttribute('data-standalone','true')")
  })

  it('never throws when the browser refuses the check', () => {
    expect(STANDALONE_MARKER_SCRIPT).toContain('try')
    expect(STANDALONE_MARKER_SCRIPT).toContain('catch')
  })
})

describe('the chrome that sits below the site header', () => {
  it('has one shared offset, in the stylesheet', () => {
    expect(globalsCss).toContain('top: calc(3.5rem + var(--psalter-top-inset) + var(--psalter-top-gap))')
  })
})
