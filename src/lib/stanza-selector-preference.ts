'use client'

/**
 * The "skip the stanza selector" preference.
 *
 * It is a device-level preference, not a psalm-level one: it says whether the
 * Stanza Selector opens before a psalm, nothing about any particular psalm.
 * So it lives in `localStorage`, never in the URL and never in the database.
 *
 * The key is shared by the two surfaces that read it: the Stanza Selector
 * itself (which writes it, and shows it so the visitor can undo it) and the
 * psalm listing (which reads it to decide whether a tap opens the psalm
 * directly).
 */

import { useCallback, useEffect, useState } from 'react'

/** The `localStorage` key holding the skip-in-future preference. */
export const STANZA_SELECTOR_SKIP_KEY = 'psalter.stanzaSelector.skip'

/** Reads the preference. Returns false when it cannot be read. */
export function readSkipStanzaSelector(): boolean {
  try {
    return localStorage.getItem(STANZA_SELECTOR_SKIP_KEY) === 'true'
  } catch {
    return false
  }
}

/** Writes the preference. */
export function writeSkipStanzaSelector(skip: boolean): void {
  try {
    localStorage.setItem(STANZA_SELECTOR_SKIP_KEY, skip ? 'true' : 'false')
  } catch {
    /* ignore — a browser that will not store it simply shows the selector
       every time, which is the safe direction */
  }
}

/**
 * The preference as state, hydrated after mount so that the server render is
 * the same for every visitor.
 */
export function useSkipStanzaSelector(): [boolean, (skip: boolean) => void] {
  const [skip, setSkip] = useState(false)

  useEffect(() => {
    setSkip(readSkipStanzaSelector())
  }, [])

  const update = useCallback((next: boolean) => {
    setSkip(next)
    writeSkipStanzaSelector(next)
  }, [])

  return [skip, update]
}
