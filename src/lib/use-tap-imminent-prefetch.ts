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
 * `FetchStrategy.LoadingBoundary` for a route without per-segment prefetching
 * (`next/dist/client/components/segment-cache/scheduler.js:465`). A
 * loading-boundary prefetch stops at the nearest `loading.tsx` — and
 * `/psalms/[id]` has one (`src/app/psalms/[id]/loading.tsx`), so the partial
 * prefetch would warm the boundary and not the psalm page itself.
 * `FetchStrategy.Full` fetches the whole route payload, which is the part
 * that warms the navigation.
 */

import { useRouter } from 'next/navigation'
import { useCallback, useRef } from 'react'
import type { FocusEvent as ReactFocusEvent } from 'react'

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
  onFocus: (event?: ReactFocusEvent) => void
}

export interface TapImminentPrefetchOptions {
  /**
   * A second thing to warm alongside the route — a data URL the target needs
   * before it can open.
   *
   * The Stanza Selector is the case this exists for: a psalm tile's tap opens
   * the selector rather than the psalm, and the selector needs that psalm's
   * stanza labels before it can show them. The psalm's route payload is still
   * warmed, because the selector's "All" option opens that psalm.
   *
   * `null`/`undefined` warms nothing extra.
   */
  dataHref?: string | null
}

/**
 * Prefetch `href` when the visitor signals intent for it.
 *
 * @param href the route to warm. `null`/`undefined` disables the prefetch,
 *   which is how a selection that does not navigate stays quiet.
 * @param options `dataHref` warms a second, non-route target at the same
 *   moment.
 */
export function useTapImminentPrefetch(
  href: string | null | undefined,
  options: TapImminentPrefetchOptions = {},
): TapImminentPrefetchHandlers {
  const router = useRouter()
  const prefetchedHref = useRef<string | null>(null)
  const prefetchedDataHref = useRef<string | null>(null)
  const { dataHref } = options

  const prefetch = useCallback(() => {
    if (!href) return
    if (prefetchedHref.current === href) return
    prefetchedHref.current = href
    try {
      router.prefetch(href, FULL_PREFETCH)
    } catch {
      // A backstop, not the main failure path. Next's `router.prefetch` does
      // not throw when the network fetch fails — the segment cache swallows
      // that error internally — so a failed prefetch normally leaves nothing
      // to catch here, and the navigation is unaffected either way.
      //
      // This branch covers a router that throws synchronously (a mocked or
      // mis-configured router). Resetting the guard lets a later attempt
      // retry, which is the right behaviour for a backstop.
      prefetchedHref.current = null
    }

    if (dataHref && prefetchedDataHref.current !== dataHref) {
      prefetchedDataHref.current = dataHref
      // The data is warmed with a plain GET. A failure here is silent on
      // purpose: the selector shows a loading state until its own request
      // answers, and a warm request that failed costs nothing but a request.
      fetch(dataHref, { method: 'GET' }).catch(() => {
        prefetchedDataHref.current = null
      })
    }
  }, [href, router, dataHref])

  const onPointerDown = useCallback(() => {
    prefetch()
  }, [prefetch])

  /**
   * Keyboard intent is the `focus` event — but only when the focus came from
   * the keyboard. A mouse click also focuses a link, and a pointer press has
   * already prefetched by then, so the focus handler would be a no-op anyway.
   * The `:focus-visible` check is what keeps a keyboard user tabbing across
   * the 136-tile listing from issuing one full-route prefetch per tile —
   * which is the same origin burst as the viewport prefetch storm PR #149
   * removed, only paced by the tab key.
   */
  const onFocus = useCallback((event?: ReactFocusEvent) => {
    const target = event?.target as Element | null | undefined
    if (target) {
      try {
        if (!target.matches(':focus-visible')) return
      } catch {
        // An engine without `:focus-visible` support: fall through and
        // prefetch. The pointerdown path has already handled pointer intent.
      }
    }
    prefetch()
  }, [prefetch])

  return { onPointerDown, onFocus }
}
