/**
 * sing-view-region — the geometry of the sing view's region.
 *
 * The sing view's region is a fixed height: the notation scrolls inside it,
 * and the document does not scroll at all (`docs/research/visitor-workflows.md`
 * §5). Its height is the dynamic viewport minus the chrome stacked above it:
 *
 *   - the site header, 56px
 *   - the top bar, 48px on a phone, 60px from `md` up
 *   - the reserved top space, `--psalter-top-inset`
 *   - the precenting bar, `--psalter-precent-inset`, on the precenting route
 *
 * The last one is the precenting bar's height, and it is the reason this is a
 * module rather than a line of JSX: the arithmetic has three cases (the
 * height, the hidden-top-bar height, and the hidden-top-bar margin) and they
 * have to agree with each other. When the chrome hides, the region grows
 * into the space the header and the top bar left — **but not into the space
 * the precenting bar left**, because that bar stays on screen: the region
 * starts below it, and its height accounts for it.
 *
 * The class strings live here because Tailwind's scanner reads the source:
 * a class built by a helper at runtime would not be generated.
 */

/** The region's height on a phone: the viewport minus the chrome above it. */
export const REGION_HEIGHT_CLASS =
  'h-[calc(100dvh_-_104px_-_var(--psalter-top-inset)_-_var(--psalter-precent-inset,0px))]'

/** The region's height from `md` up, where the top bar is 60px rather than 48px. */
export const REGION_HEIGHT_CLASS_MD =
  'md:h-[calc(100dvh_-_116px_-_var(--psalter-top-inset)_-_var(--psalter-precent-inset,0px))]'

/**
 * The inline styles for the region, for the case where the chrome is hidden.
 *
 * `topBarHidden` means the header and the top bar have hidden. They are
 * hidden but still in the flow, so the region's margin pulls it up over them
 * — by the height of the two of them (104px) and the reserved top space. It
 * does **not** pull it up over the precenting bar, which is still on screen.
 */
export function singViewRegionStyle({
  topBarHidden,
  bottomBarHidden,
}: {
  topBarHidden: boolean
  bottomBarHidden: boolean
}): React.CSSProperties {
  return {
    height: topBarHidden ? 'calc(100dvh - var(--psalter-precent-inset, 0px))' : undefined,
    marginTop: topBarHidden ? 'calc(-104px - var(--psalter-top-inset))' : undefined,
    paddingBottom: bottomBarHidden ? '0px' : undefined,
  }
}
