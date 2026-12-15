/**
 * sticky-chrome — where the page's sticky pieces sit.
 *
 * The site's chrome stacks: the site header at the top of the viewport, the
 * search-and-filter bar below it, and a table's header row below that. Two of
 * those are pinned by measurement (the site header's height changes on a
 * notched phone) and one was pinned by a hardcoded 56px, which is what put
 * the tune list's header row in the wrong place on a phone (issue #166).
 *
 * One function, one number: the site header's measured height is the base for
 * everything that stacks under it.
 */

export interface StickyChromeHeights {
  /** The rendered height of the site header, in pixels. */
  siteHeaderHeight: number
  /** The rendered height of the search-and-filter bar, in pixels. */
  filterBarHeight: number
}

export interface StickyChromeOffsets {
  /** Where the search-and-filter bar sticks. */
  filterBarTop: number
  /** Where a table's header row sticks. */
  headerRowTop: number
}

/**
 * The sticky offsets of the chrome that stacks under the site header.
 *
 * The filter bar sticks directly below the site header, and the table's
 * header row directly below the filter bar — so the three always touch, with
 * no overlap and no gap, whatever the device's safe-area inset is.
 */
export function stickyChromeOffsets(heights: StickyChromeHeights): StickyChromeOffsets {
  const siteHeaderHeight = Math.max(0, heights.siteHeaderHeight)
  const filterBarHeight = Math.max(0, heights.filterBarHeight)
  return {
    filterBarTop: siteHeaderHeight,
    headerRowTop: siteHeaderHeight + filterBarHeight,
  }
}
