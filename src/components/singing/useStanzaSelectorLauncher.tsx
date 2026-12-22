'use client'

/**
 * useStanzaSelectorLauncher — opening the Stanza Selector for a psalm the
 * visitor has not opened yet.
 *
 * The selector is opened *before* a psalm, from the psalm listing or from the
 * sing view's own psalm picker. At that moment there is no psalm page and no
 * lyrics in front of the visitor: the listing rows carry no lyrics
 * (`fetchPsalmListRows` selects the display fields only), so the stanza labels
 * have to be fetched for the one psalm the selector is about.
 *
 * The labels come from `/api/psalms/[id]/stanzas`, which derives them from the
 * same `lyrics_structured` the psalm page uses — so the boxes in the selector
 * and the label in the top bar always agree.
 */

import { useCallback, useState } from 'react'
import { StanzaSelectorModal } from './StanzaSelectorModal'
import type { StanzaLabel } from '@/lib/stanza-verse-labels'
import type { PsalmRow } from '@/components/PsalmListingGrid'

export interface StanzaSelectorTarget {
  psalmId: number
  versionId: number | null
  /** The psalm's display label, e.g. "Psalm 23" or "119:1-8 (a)". */
  label: string
  /** The slug the psalm is opened at. */
  slug: string
}

export interface UseStanzaSelectorLauncher {
  /** Opens the selector for a psalm, fetching its stanza labels. */
  openFor: (psalm: PsalmRow) => void
  /** The modal, to be rendered by the caller. */
  modal: React.ReactNode
}

/**
 * Builds the label the selector's title carries for a psalm.
 */
export function psalmLabelFor(psalm: PsalmRow): string {
  const base = psalm.displayLabel.includes(':')
    ? `Psalm ${psalm.displayLabel}`
    : `Psalm ${psalm.displayLabel.replace(/\*$/, '')}`
  return base
}

/**
 * The `?stanzas=` query for a selection, or the empty string for "all".
 */
export function stanzasQueryFor(selection: number[] | null): string {
  if (!selection || selection.length === 0) return ''
  return `?stanzas=${selection.join(',')}`
}

export function useStanzaSelectorLauncher(options: {
  /** Called when the visitor chooses stanzas (or All) for the psalm. */
  onChosen: (target: StanzaSelectorTarget, selection: number[] | null) => void
}): UseStanzaSelectorLauncher {
  const [target, setTarget] = useState<StanzaSelectorTarget | null>(null)
  const [labels, setLabels] = useState<StanzaLabel[]>([])
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)

  const openFor = useCallback((psalm: PsalmRow) => {
    const chosen: StanzaSelectorTarget = {
      psalmId: psalm.id,
      versionId: psalm.versionId ?? null,
      label: psalmLabelFor(psalm),
      slug: psalm.slug,
    }
    setTarget(chosen)
    setLoading(true)
    setFailed(false)
    setLabels([])

    const version = psalm.versionId ? `?version=${psalm.versionId}` : ''
    fetch(`/api/psalms/${psalm.id}/stanzas${version}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('failed'))))
      .then((data: {
        stanzas?: Array<{
          index: number
          label: string
          verseRange?: string
          spans?: Array<{ verse: number; part: string | null }>
          firstVerse: number
          lastVerse: number
        }>
      }) => {
        setLabels(
          (data.stanzas ?? []).map((s) => ({
            index: s.index,
            label: s.label,
            verseRange: s.verseRange ?? s.label.replace(/^v{1,2}\.?\s*/, ''),
            spans: s.spans ?? [],
            firstVerse: s.firstVerse,
            lastVerse: s.lastVerse,
          })),
        )
        setLoading(false)
      })
      .catch(() => {
        setLoading(false)
        setFailed(true)
      })
  }, [])

  const modal = (
    <StanzaSelectorModal
      open={target !== null}
      onClose={() => setTarget(null)}
      psalmLabel={target?.label ?? ''}
      labels={labels}
      selection={[]}
      loading={loading}
      failed={failed}
      onConfirm={(selection) => {
        if (!target) return
        options.onChosen(target, selection)
        setTarget(null)
      }}
    />
  )

  return { openFor, modal }
}
