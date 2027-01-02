'use client'

import { useCallback, useEffect, useState } from 'react'
import { authClient } from '@/lib/auth-client'

/**
 * The reader's own state for the page they are on — issue #325.
 *
 * The psalm and tune pages are statically rendered and edge-cached, so
 * nothing about a reader may be in their HTML. This hook fetches the
 * reader's library in the browser and holds it.
 *
 * It asks the endpoint only when there is a reader at all. An anonymous
 * visitor pays nothing: the session is the same call the site header makes
 * on every page, and the library endpoint is never called without one.
 */

export type ReaderTargetKind = 'psalm' | 'tune'

export interface ReaderSettings {
  preferOwnTune: boolean
  seenTuneChangeHint: boolean
  seenOpenModal: boolean
}

export interface ReaderLibraryState {
  psalmVersionId: number | null
  tuneId: number | null
  psalmFavourite: boolean
  tuneFavourite: boolean
  psalmNote: string | null
  tuneNote: string | null
  ownTuneId: number | null
  /** The name of that tune, so the picker can label it. */
  ownTuneName: string | null
  settings: ReaderSettings
}

export interface UseReaderLibrary {
  /**
   * Whether the session has been checked yet.
   *
   * Until it has, `signedIn` is false — but that means "not known", not
   * "not signed in". A part that draws something different for a signed-out
   * visitor needs this, or a signed-in reader sees the signed-out version
   * for the moment the session takes to come back.
   */
  sessionChecked: boolean
  /** Whether there is a signed-in reader. */
  signedIn: boolean
  /** The reader's state for the page, once it has arrived. */
  state: ReaderLibraryState | null
  /** Whether the state is still on its way. */
  loading: boolean
  /** Marks or unmarks a psalm versification. */
  setPsalmFavourite: (favourited: boolean) => Promise<void>
  /** Marks or unmarks a tune. */
  setTuneFavourite: (favourited: boolean) => Promise<void>
  /** Keeps a note on a psalm versification. An empty note removes it. */
  setPsalmNote: (body: string) => Promise<void>
  /** Keeps a note on a tune. An empty note removes it. */
  setTuneNote: (body: string) => Promise<void>
  /**
   * The pairing the server reported when the page's library was fetched.
   *
   * This is the pairing the reader *had* when they opened the page. It
   * does not change when they keep a tune during the visit — that pairing
   * is `state.ownTuneId`.
   *
   * The difference matters for the question about how psalms open: it is
   * asked about a psalm the reader opens with a tune of their own, not
   * about the moment they keep one.
   *
   * It carries the psalm it belongs to, so a reader who moves from one
   * psalm to another is never asked about the psalm they came from.
   */
  ownTuneOnLoad: { psalmVersionId: number; tuneId: number } | null
  /**
   * Keeps a tune for a psalm versification, or stops keeping one.
   *
   * The name is given alongside the id so the picker's label stays right
   * without a second round trip.
   */
  setOwnTune: (tuneId: number | null, tuneName?: string | null) => Promise<void>
  /** Changes the reader's preferences. */
  setSettings: (patch: Partial<ReaderSettings>) => Promise<void>
}

export function useReaderLibrary({
  psalmVersionId = null,
  tuneId = null,
}: {
  psalmVersionId?: number | null
  tuneId?: number | null
}): UseReaderLibrary {
  const [state, setState] = useState<ReaderLibraryState | null>(null)
  const [loading, setLoading] = useState(false)
  // The pairing as the server reported it when the page was fetched. Kept
  // apart from `state.ownTuneId`, which changes the moment the reader keeps
  // a tune during this visit.
  const [ownTuneOnLoad, setOwnTuneOnLoad] = useState<{
    psalmVersionId: number
    tuneId: number
  } | null>(null)

  // The session comes from Better Auth's own store, which the site header
  // reads too. That store holds one answer for the whole page, so this costs
  // no request of its own — where a call of its own would have asked the same
  // question twice.
  const {
    data: session,
    isPending: sessionPending,
    error: sessionError,
  } = authClient.useSession()

  const signedIn = !!session?.user

  // The session has been answered once it is no longer pending. Until then,
  // "not signed in" would be a guess. A request that failed counts as
  // answered too — the visitor is treated as signed out rather than left
  // in the "not known yet" state for ever.
  //
  // Once answered, it stays answered: the store refetches the session in
  // the background (on window focus, say), and for a visitor with no
  // session that refetch marks the answer as pending again. The reader's
  // own rows must not disappear and come back because of it.
  const [sessionChecked, setSessionChecked] = useState(false)
  useEffect(() => {
    if (!sessionPending || sessionError != null) setSessionChecked(true)
  }, [sessionPending, sessionError])

  useEffect(() => {
    let cancelled = false

    async function load() {
      if (!signedIn) {
        setState(null)
        setOwnTuneOnLoad(null)
        setLoading(false)
        return
      }

      // The pairing from the last psalm is cleared before the new one
      // arrives, so the reader is never asked about the psalm they came
      // from while the next one is on its way.
      setOwnTuneOnLoad(null)
      setLoading(true)

      const params = new URLSearchParams()
      if (psalmVersionId != null) params.set('psalmVersionId', String(psalmVersionId))
      if (tuneId != null) params.set('tuneId', String(tuneId))

      try {
        const res = await fetch(`/api/reader/library?${params.toString()}`, {
          cache: 'no-store',
        })
        if (!res.ok) {
          if (!cancelled) {
            setState(null)
            setOwnTuneOnLoad(null)
          }
          return
        }
        const body = (await res.json()) as ReaderLibraryState
        if (!cancelled) {
          setState(body)
          setOwnTuneOnLoad(
            body.ownTuneId != null && body.psalmVersionId != null
              ? { psalmVersionId: body.psalmVersionId, tuneId: body.ownTuneId }
              : null,
          )
        }
      } catch {
        if (!cancelled) {
          setState(null)
          setOwnTuneOnLoad(null)
        }
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [signedIn, psalmVersionId, tuneId])

  const post = useCallback(async (path: string, body: Record<string, unknown>) => {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    if (!res.ok) throw new Error('The change could not be saved.')
  }, [])

  const setPsalmFavourite = useCallback(
    async (favourited: boolean) => {
      if (psalmVersionId == null) return
      await post('/api/reader/favourites', {
        kind: 'psalm',
        targetId: psalmVersionId,
        favourited,
      })
      setState((prev) => (prev ? { ...prev, psalmFavourite: favourited } : prev))
    },
    [post, psalmVersionId],
  )

  const setTuneFavourite = useCallback(
    async (favourited: boolean) => {
      if (tuneId == null) return
      await post('/api/reader/favourites', {
        kind: 'tune',
        targetId: tuneId,
        favourited,
      })
      setState((prev) => (prev ? { ...prev, tuneFavourite: favourited } : prev))
    },
    [post, tuneId],
  )

  const setPsalmNote = useCallback(
    async (note: string) => {
      if (psalmVersionId == null) return
      await post('/api/reader/notes', {
        kind: 'psalm',
        targetId: psalmVersionId,
        body: note,
      })
      setState((prev) => (prev ? { ...prev, psalmNote: note.trim() || null } : prev))
    },
    [post, psalmVersionId],
  )

  const setTuneNote = useCallback(
    async (note: string) => {
      if (tuneId == null) return
      await post('/api/reader/notes', {
        kind: 'tune',
        targetId: tuneId,
        body: note,
      })
      setState((prev) => (prev ? { ...prev, tuneNote: note.trim() || null } : prev))
    },
    [post, tuneId],
  )

  const setOwnTune = useCallback(
    async (nextTuneId: number | null, nextTuneName?: string | null) => {
      if (psalmVersionId == null) return
      await post('/api/reader/psalm-tune', {
        psalmVersionId,
        tuneId: nextTuneId,
      })
      setState((prev) =>
        prev
          ? {
              ...prev,
              ownTuneId: nextTuneId,
              ownTuneName: nextTuneId == null ? null : (nextTuneName ?? prev.ownTuneName),
            }
          : prev,
      )
    },
    [post, psalmVersionId],
  )

  const setSettings = useCallback(
    async (patch: Partial<ReaderSettings>) => {
      await post('/api/reader/preferences', patch)
      setState((prev) =>
        prev ? { ...prev, settings: { ...prev.settings, ...patch } } : prev,
      )
    },
    [post],
  )

  return {
    sessionChecked,
    signedIn,
    state,
    loading,
    ownTuneOnLoad,
    setPsalmFavourite,
    setTuneFavourite,
    setPsalmNote,
    setTuneNote,
    setOwnTune,
    setSettings,
  }
}
