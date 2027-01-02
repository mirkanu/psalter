'use client'

// Dependency-free external store for the "sign in to use this" prompt —
// issue #337.
//
// The prompt is opened from the Gear menu and from the tune page's card,
// both of which sit inside a popover or a portal of their own. Rendering the
// prompt there would have it dismissed by the popover's own outside-click
// handling before the reader could read it.
//
// So the prompt lives at the root of the site, in ReaderSignInPromptHost,
// and these two functions are how the surfaces ask for it. The same pattern
// as the install dialog's store (src/lib/install-dialog-store.ts).
//
// SSR-safe via useSyncExternalStore's `getServerSnapshot`. The store only
// ever transitions client-side, so the server always renders the closed
// prompt.

import { useSyncExternalStore } from 'react'

let openFlag = false
const listeners = new Set<() => void>()

function emit(): void {
  for (const listener of listeners) listener()
}

/** Asks for the prompt to be shown. */
export function openReaderSignInPrompt(): void {
  if (openFlag) return
  openFlag = true
  emit()
}

/** Puts the prompt away. */
export function closeReaderSignInPrompt(): void {
  if (!openFlag) return
  openFlag = false
  emit()
}

function subscribe(cb: () => void): () => void {
  listeners.add(cb)
  return () => {
    listeners.delete(cb)
  }
}

function getSnapshot(): boolean {
  return openFlag
}

function getServerSnapshot(): boolean {
  return false
}

/** Whether the prompt is showing. */
export function useReaderSignInPromptOpen(): boolean {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
}
