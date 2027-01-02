'use client'

import { Star } from 'lucide-react'
import { useReaderLibraryContext } from '@/components/reader/ReaderLibraryProvider'

/**
 * The reader's own tune, at the top of the tune picker — issue #325.
 *
 * The operator asked for a personally matched tune to be marked as such in
 * the tune selector in a psalm view. This is that mark: the reader's own
 * tune, at the top of the list, labelled.
 *
 * It draws nothing for an anonymous visitor, and nothing for a reader who
 * has not kept a tune for this psalm.
 */
export function ReaderOwnTuneSection({
  onSelect,
  isCurrent = false,
}: {
  /** Called with the reader's own tune when they tap it. */
  onSelect?: (tuneId: number) => void
  /** Whether the reader's own tune is the one already in play. */
  isCurrent?: boolean
}) {
  const library = useReaderLibraryContext()

  if (!library?.signedIn) return null

  const ownTuneId = library.state?.ownTuneId ?? null
  const ownTuneName = library.state?.ownTuneName ?? null

  if (ownTuneId == null || !ownTuneName) return null

  return (
    <div
      data-reader-own-tune-section
      className="rounded-md border border-amber-200 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-800 px-3 py-2"
    >
      <div className="flex items-center gap-2 text-sm text-amber-900 dark:text-amber-200">
        <Star className="size-4 shrink-0" fill="currentColor" aria-hidden="true" />
        <span className="font-medium">Your tune</span>
        {isCurrent && (
          <span className="text-xs opacity-80">(in play now)</span>
        )}
      </div>
      <p className="mt-0.5 text-sm text-amber-900 dark:text-amber-200">
        {ownTuneName}
      </p>
      {onSelect && (
        <button
          type="button"
          data-reader-own-tune-select
          onClick={() => onSelect(ownTuneId)}
          className="mt-1 text-xs underline underline-offset-2"
        >
          Use this tune
        </button>
      )}
    </div>
  )
}
