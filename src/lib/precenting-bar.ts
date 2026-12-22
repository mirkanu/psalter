/**
 * precenting-bar — the precenting bar's height.
 *
 * The precenting route stacks a green bar above the sing view's chrome, and
 * the sing view's region is a fixed height that subtracts the chrome stacked
 * above it. The bar's height therefore has to be carried into that
 * arithmetic — as `--psalter-precent-inset`, which the precenting page sets
 * and every other page leaves at zero.
 *
 * **The number lives here, and not in the bar's own module**, because that
 * module is a client component (`'use client'`). A server component that
 * imports a *value* from a client module gets a client reference, not the
 * value: the string it produces is a function that throws when it is called.
 * Written into a custom property, that makes the whole `calc()` invalid, the
 * region's height falls back to `auto`, the region grows to the height of its
 * content, and the document scrolls — which is exactly the bug this constant
 * was introduced to fix. The plain module has no such boundary.
 */

/** The precenting bar's height, in pixels. */
export const PRECENTING_BAR_HEIGHT = 36
