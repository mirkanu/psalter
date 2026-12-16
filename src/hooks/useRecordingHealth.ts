'use client'

/**
 * useRecordingHealth — is the recording about to be shown still alive?
 *
 * The SoundCloud widget is a cross-origin iframe, so a dead track can only
 * be detected outside the frame: the page asks the site's own server, which
 * answers from its record of what it already knows and only goes out to
 * SoundCloud when that record is stale.
 *
 * The rules the failsafe lives by:
 *
 *   - A failure to answer is NOT a failure of the recording. If the check
 *     cannot be made, the recording is offered as usual — a site that cannot
 *     answer must not stop a visitor hearing the tune.
 *   - The answer is cached for the page's lifetime, so a page that shows the
 *     same recording in two places asks once.
 */

import { useEffect, useState } from 'react'

/**
 * How long the page waits for the answer before offering the recording
 * anyway. The answer usually comes from the site's own record in a few
 * milliseconds; this is the bound for the rare case where the server has
 * to go out to SoundCloud first.
 */
export const RECORDING_HEALTH_WAIT_MS = 10_000

/**
 * The grace period during which the player is held back, so a broken
 * recording does not flash the third party's error message on its way out.
 * After it, the player is shown whether or not the answer has arrived.
 */
export const RECORDING_HEALTH_GRACE_MS = 2_500

export type RecordingHealthState = 'unknown' | 'ok' | 'dead'

export interface RecordingHealthResult {
  /** 'unknown' until the answer arrives; 'dead' only when it says so. */
  state: RecordingHealthState
  /** The title the recording resolved to, when known. */
  title: string | null
  /** The tune the recording belongs to, when known. */
  tune: string | null
}

/** The answer for one recording, shared by every component on the page. */
const cache = new Map<string, RecordingHealthResult>()

/** In-flight requests, so two components asking at once make one request. */
const inFlight = new Map<string, Promise<RecordingHealthResult>>()

const DEFAULT_RESULT: RecordingHealthResult = { state: 'unknown', title: null, tune: null }

/** The page the visitor is on — named in the alert email. */
export function currentPagePath(): string | null {
  if (typeof window === 'undefined') return null
  const path = window.location?.pathname
  return path && path !== '/' ? path : null
}

/**
 * Ask the server about one recording.
 *
 * Resolves 'ok' for anything that is not an explicit "dead", so a failed or
 * unanswered check never removes a recording.
 */
export async function fetchRecordingHealth(
  url: string,
  page: string | null,
): Promise<RecordingHealthResult> {
  const key = `${url}::${page ?? ''}`
  const cached = cache.get(key)
  if (cached) return cached

  const existing = inFlight.get(key)
  if (existing) return existing

  const request = (async (): Promise<RecordingHealthResult> => {
    try {
      const params = new URLSearchParams({ url })
      if (page) params.set('page', page)
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), RECORDING_HEALTH_WAIT_MS)
      let res: Response
      try {
        res = await fetch(`/api/recordings/health?${params.toString()}`, {
          signal: controller.signal,
        })
      } finally {
        clearTimeout(timer)
      }
      if (!res.ok) return { ...DEFAULT_RESULT, state: 'ok' }
      const data = (await res.json()) as {
        status?: string
        title?: string | null
        tune?: string | null
      }
      const result: RecordingHealthResult = {
        state: data.status === 'dead' ? 'dead' : 'ok',
        title: data.title ?? null,
        tune: data.tune ?? null,
      }
      cache.set(key, result)
      return result
    } catch {
      // A check that cannot be made is not a dead recording.
      return { ...DEFAULT_RESULT, state: 'ok' }
    } finally {
      inFlight.delete(key)
    }
  })()

  inFlight.set(key, request)
  return request
}

/**
 * Ask about a recording while it is being rendered.
 *
 * The result is 'unknown' at first, and 'ok' while the answer is awaited —
 * the recording is offered throughout, unless the answer says it is dead.
 * After the grace period the answer is no longer waited for, so a slow or
 * unreachable server cannot hold a recording back.
 */
export function useRecordingHealth(
  url: string | null,
  page: string | null = null,
): RecordingHealthResult {
  const [result, setResult] = useState<RecordingHealthResult>(() =>
    url ? cache.get(`${url}::${page ?? ''}`) ?? DEFAULT_RESULT : DEFAULT_RESULT,
  )

  useEffect(() => {
    if (!url) return
    const key = `${url}::${page ?? ''}`
    const cached = cache.get(key)
    if (cached) {
      setResult(cached)
      return
    }
    let cancelled = false
    // The grace period: after it, the recording is offered even if the
    // answer has not arrived. A 'dead' answer still replaces it.
    const grace = setTimeout(() => {
      if (!cancelled) setResult((current) => (current.state === 'unknown' ? { ...current, state: 'ok' } : current))
    }, RECORDING_HEALTH_GRACE_MS)
    fetchRecordingHealth(url, page).then((answer) => {
      if (!cancelled) setResult(answer)
    })
    return () => {
      cancelled = true
      clearTimeout(grace)
    }
  }, [url, page])

  return result
}

/** Clears the cached answers. Used by tests. */
export function resetRecordingHealthCache(): void {
  cache.clear()
  inFlight.clear()
}
