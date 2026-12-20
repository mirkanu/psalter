import { describe, it, expect } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

// The iOS status bar band, and who owns it.
//
// The site used to lay out edge to edge under the band
// (`viewportFit: "cover"` with `statusBarStyle: "black-translucent"`), which
// meant the site owned it: the header painted it — so its top strip showed
// the blurred page behind a 95%-opaque header, which read as a shaded band —
// and the menu drawer and the modals were drawn under the clock, so the
// drawer's first entry and a modal's grabber and close button were hidden
// (issue #247).
//
// The fix is the opposite arrangement: iOS draws the band, the web view
// starts below it, and the site paints nothing there. That is a fact about
// the metadata and the stylesheet, so it is asserted here — the symptom
// itself needs a real iPhone.

const read = (relative: string) =>
  readFileSync(fileURLToPath(new URL(relative, import.meta.url)), 'utf8')

const layout = read('./layout.tsx')
const globalsCss = read('./globals.css')
const siteHeader = read('../components/SiteHeader.tsx')
const singingView = read('../components/singing/SingingView.tsx')
const psalmLoading = read('./psalms/[id]/loading.tsx')
const singLoading = read('./precent/[id]/sing/[pos]/loading.tsx')

/** Remove comments so explanatory prose cannot satisfy — or break — a check. */
function stripComments(text: string): string {
  return text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '')
}

describe('the iOS 26 edge strip', () => {
  // iOS 26 and later draw a progressive blur over the top of an installed
  // web app — about 40pt past the status bar, at rest — and no meta tag
  // turns it off. WebKit leaves the blur out when the box it finds 4px
  // under the middle of the top edge is fixed or sticky, nearly full
  // width, and has a background. The strip is that box.
  it('is a fixed, full-width box with a background', () => {
    expect(globalsCss).toContain('.psalter-edge-strip')
    expect(globalsCss).toMatch(/\.psalter-edge-strip\s*\{[^}]*position:\s*fixed/)
    expect(globalsCss).toMatch(/inset:\s*0 0 auto/)
    expect(globalsCss).toMatch(/height:\s*max\(env\(safe-area-inset-top,\s*0px\),\s*11px\)/)
    expect(globalsCss).toMatch(/background:\s*var\(--background\)/)
    expect(globalsCss).toMatch(/background-clip:\s*text/)
    expect(globalsCss).toMatch(/pointer-events:\s*none/)
  })

  it('is shown only in an installed app, and only on iOS', () => {
    expect(globalsCss).toMatch(/@supports \(-webkit-touch-callout:\s*none\)/)
    expect(globalsCss).toMatch(/@media \(display-mode: standalone\), \(display-mode: fullscreen\)/)
  })

  it('is in the document', () => {
    expect(layout).toContain('psalter-edge-strip')
  })
})

describe('the iOS status bar band', () => {
  it('is owned by iOS, not by the site', () => {
    expect(stripComments(layout)).toMatch(/statusBarStyle:\s*'default'/)
    expect(stripComments(layout)).not.toMatch(/statusBarStyle:\s*'black-translucent'/)
  })

  it('is not reserved as empty space by the site', () => {
    // No guaranteed band: the site's header must not carry an empty strip.
    // (The edge strip's own height uses the inset, but it reserves nothing —
    // it paints nothing.)
    expect(globalsCss).not.toMatch(/--psalter-top-inset:\s*max\(/)
    expect(globalsCss).not.toContain('data-standalone')
  })

  it('leaves the reserved value as the device inset alone', () => {
    expect(globalsCss).toMatch(/--psalter-top-inset:\s*env\(safe-area-inset-top,\s*0px\)/)
  })

  it('gives the header its padding from the shared value', () => {
    expect(siteHeader).toContain('psalter-top-chrome')
    expect(siteHeader).not.toContain('env(safe-area-inset-top)')
  })

  it('gives the chrome below the header the same shared value', () => {
    expect(globalsCss).toContain(
      'top: calc(3.5rem + var(--psalter-top-inset))',
    )
    expect(singingView).not.toContain('env(safe-area-inset-top)')
    expect(psalmLoading).not.toContain('env(safe-area-inset-top)')
    expect(singLoading).not.toContain('env(safe-area-inset-top)')
  })
})
