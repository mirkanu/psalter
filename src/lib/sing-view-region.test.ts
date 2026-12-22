import { describe, it, expect } from 'vitest'
import {
  REGION_HEIGHT_CLASS,
  REGION_HEIGHT_CLASS_MD,
  singViewRegionStyle,
} from './sing-view-region'

/**
 * The sing view's region is a fixed height: the viewport minus the chrome
 * stacked above it. These are the contracts that matter:
 *
 *   1. The height subtracts the precenting bar's height, so the region's
 *      bottom does not run under the fixed bottom bar on the precenting
 *      route.
 *   2. When the chrome hides, the region's *margin* does not pull it up over
 *      the precenting bar: that bar stays on screen. The height accounts for
 *      it instead.
 *   3. The two heights — the plain one and the hidden-chrome one — and the
 *      margin agree with each other.
 */
describe("the sing view's region", () => {
  it('subtracts the precenting bar from its height', () => {
    expect(REGION_HEIGHT_CLASS).toContain('--psalter-precent-inset')
    expect(REGION_HEIGHT_CLASS_MD).toContain('--psalter-precent-inset')
  })

  it('subtracts the reserved top space too', () => {
    expect(REGION_HEIGHT_CLASS).toContain('--psalter-top-inset')
  })

  it('grows into the space the header and the top bar left', () => {
    const style = singViewRegionStyle({
      topBarHidden: true,
      bottomBarHidden: false,
    })
    expect(style.height).toBe('calc(100dvh - var(--psalter-precent-inset, 0px))')
    expect(style.marginTop).toBe('calc(-104px - var(--psalter-top-inset))')
  })

  it('does not pull the region up over the precenting bar', () => {
    // The precenting bar stays on screen when the chrome hides, so the
    // margin must not cover it: the region starts below the bar, and its
    // height accounts for the bar's 36px.
    const style = singViewRegionStyle({
      topBarHidden: true,
      bottomBarHidden: false,
    })
    expect(style.marginTop).not.toContain('--psalter-precent-inset')
  })

  it('leaves the region alone when the chrome is showing', () => {
    const style = singViewRegionStyle({
      topBarHidden: false,
      bottomBarHidden: false,
    })
    expect(style.height).toBeUndefined()
    expect(style.marginTop).toBeUndefined()
    expect(style.paddingBottom).toBeUndefined()
  })

  it('drops the bottom padding when the bottom bar is hidden', () => {
    const style = singViewRegionStyle({
      topBarHidden: false,
      bottomBarHidden: true,
    })
    expect(style.paddingBottom).toBe('0px')
  })
})
