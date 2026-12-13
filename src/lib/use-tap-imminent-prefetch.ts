'use client'

/**
 * Tap-imminent prefetch (issue #150).
 *
 * The site's `Link` wrapper turns prefetch off by default, because prefetching
 * on viewport meant the psalm listing issued 213 route-payload requests
 * covering 53 pages the moment it rendered (PR #149). Turning it off cost the
 * listing -> psalm tap 47 ms (93 ms -> 140 ms), because the payload for the
 * tapped tile was no longer in the browser's segment cache.
 *
 * This hook is the third option: prefetch the one target the visitor has
 * signalled intent for, at the moment of the signal.
 *
 * `docs/research/visitor-workflows.md` ("Prefetch on hover is the wrong
 * primitive", Fact 5) is the binding source. On a phone there is no hover, so
 * the touch itself is the only intent signal available.
 *
 * Why not `<Link prefetch>`? Next 16 gates its intent prefetch (touchstart /
 * mouseenter) on the same `prefetchEnabled` flag as its viewport prefetch
 * (`next/dist/client/app-dir/link.js:108` and `:350`), so there is no prop
 * value that gives one without the other. The router API can be given one
 * target at a time, which is what this does.
 *
 * Why `kind: 'full'`? `router.prefetch` defaults to `PrefetchKind.AUTO`, which
 * resolves to `FetchStrategy.PPR` and is then downgraded to
 * `FetchStrategy.LoadingBoundary` for a route without per-segment
 * prefetching (`next/dist/client/components/segment-cache/scheduler.js:465`).
 * That prefetches only up to the nearest loading boundary - for
 * `/psalms/[slug]`, the page segment we actually want. `FetchStrategy.Full`
 * fetches the whole route payload, which is what warms the navigation.
 */

import { useRouter } from 'next/navigation'
import { useCallback, useRef } from 'react'

/**
 * `router.prefetch`'s `kind` option is typed as Next's internal `PrefetchKind`
 * string enum, which Next does not re-export from any public entry point. The
 * runtime value of `PrefetchKind.FULL` is the plain string `'full' - see
 * `next/dist/client/components/router-reducer/router-reducer-types.js` - so
 * this is the same value the enum carries, without a deep import into Next's
 * internals.
 */
type PrefetchKindOption = Parameters<ReturnType<typeof useRouter>['prefetch']>[1]

const FULL_PREFETCH = { kind: 'full' } as unknown as PrefetchKindOption

export interface TapImminentPrefetchHandlers {
  /** Attach to the target's `pointerdown` (mouse, touch and pen). */
  onPointerDown: () => void
  /** Attach to the target's `focus`, so keyboard users get the same head start. */
  onFocus: () => void
}

/**
 * Prefetch `href` when the visitor signals intent for it.
 *
 * @param href the route to warm. `null`/`undefined` disables the prefetch,
 *   which is how a selection that does not navigate stays quiet.
 */
export function useTapImminentPrefetch(
  href: string | null | undefined
): TapImminentPrefetchHandlers {
  const router = useRouter()
  const prefetchedHref = useRef<string | null>(null)

  const prefetch = useCallback(() => {
    if (!href) return
    if (prefetchedHref.current === href) return
    prefetchedHref.current = href
    try {
      router.prefetch(href, FULL_PREFETCH)
    } catch {
      // A prefetch that fails must never break the navigation: the tap still
      // navigates, and the payload is fetched on demand exactly as it would
      // be with no prefetch at all. Allow a later attempt to retry.
      prefetchedHref.current = null
    }
  }, [href, router])

  const onPointerDown = useCallback(() => {
    prefetch()
  }, [prefetch])

  const onFocus = useCallback(() => {
    prefetch()
  }, [prefetch])

  return { onPointerDown, onFocus }
}
