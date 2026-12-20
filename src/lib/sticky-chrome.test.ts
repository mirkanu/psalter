import { describe, it, expect } from 'vitest'
import { stickyChromeOffsets } from './sticky-chrome'

describe('stickyChromeOffsets', () => {
  it('stacks the filter bar directly below the site header', () => {
    const o = stickyChromeOffsets({ siteHeaderHeight: 56, filterBarHeight: 84 })
    expect(o.filterBarTop).toBe(56)
  })

  it('stacks the table header row directly below the filter bar', () => {
    const o = stickyChromeOffsets({ siteHeaderHeight: 56, filterBarHeight: 84 })
    expect(o.headerRowTop).toBe(140)
  })

  it('follows a taller site header — the notched-phone case (#166)', () => {
    // The site header adds the reserved top space (the device's safe-area
    // inset, and in the installed app a guaranteed status-bar band plus a
    // gap) on top of its own 56px, so on a notched iPhone it is 56 + 47 =
    // 103px tall. A hardcoded 56 for the filter bar would have put it
    // underneath the header.
    const o = stickyChromeOffsets({ siteHeaderHeight: 103, filterBarHeight: 84 })
    expect(o.filterBarTop).toBe(103)
    expect(o.headerRowTop).toBe(187)
  })

  it('leaves no gap and no overlap between the three pieces', () => {
    for (const siteHeaderHeight of [56, 103, 115]) {
      for (const filterBarHeight of [0, 84, 120]) {
        const o = stickyChromeOffsets({ siteHeaderHeight, filterBarHeight })
        expect(o.filterBarTop).toBe(siteHeaderHeight)
        expect(o.headerRowTop).toBe(siteHeaderHeight + filterBarHeight)
        // The filter bar's bottom edge is the header row's top edge.
        expect(o.filterBarTop + filterBarHeight).toBe(o.headerRowTop)
      }
    }
  })

  it('never produces a negative offset', () => {
    const o = stickyChromeOffsets({ siteHeaderHeight: -10, filterBarHeight: -5 })
    expect(o.filterBarTop).toBe(0)
    expect(o.headerRowTop).toBe(0)
  })
})
