// The stanza labels of one psalm version — the data the Stanza Selector needs.
//
// The selector is opened *before* a psalm, from the psalm listing or from the
// sing view's own psalm picker, so at that moment the visitor has no psalm
// page and no lyrics in front of them. The listing rows carry no lyrics
// (`fetchPsalmListRows` selects the display fields only), so the labels have to
// be fetched for the one psalm the selector is about.
//
// The labels are DERIVED, never stored: this route reads the version's
// `lyrics_structured` and runs the same pure module the sing view runs
// (`src/lib/stanza-verse-labels.ts`), so the box labels in the selector and
// the labels in the top bar always agree.
//
// `?version=` names the psalm version whose stanzas to list. It matters for a
// psalm published in more than one versification, and for a Psalm 119 section,
// where each section is its own version with its own stanzas. Without it the
// canonical versification is used — the same rule the psalm page follows
// (`src/lib/canonical-psalm-version.ts`).
//
// Public endpoint — no auth, no admin gate. It exposes only the verse-range
// label of each stanza, which is derived from lyrics the psalm pages already
// publish.
//
// Cache: `private, max-age=0, must-revalidate` — the same policy as
// /api/build-version, so a re-import of the lyrics is picked up rather than
// pinned in the browser.

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { psalmVersions } from '@/db/schema'
import { and, eq } from 'drizzle-orm'
import { deriveStanzaLabels } from '@/lib/stanza-verse-labels'
import type { StructuredLyrics } from '@/lib/lyrics-structured'

export const dynamic = 'force-dynamic'

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params
  const psalmId = parseInt(id, 10)
  if (!Number.isFinite(psalmId) || psalmId < 1 || psalmId > 150) {
    return NextResponse.json(
      { error: 'unknown psalm' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  const url = new URL(request.url)
  const versionParam = url.searchParams.get('version')
  const versionId = versionParam ? parseInt(versionParam, 10) : NaN

  const rows = await db
    .select({
      id: psalmVersions.id,
      psalterNumber: psalmVersions.psalterNumber,
      lyrics: psalmVersions.lyricsStructured,
    })
    .from(psalmVersions)
    .where(
      Number.isFinite(versionId)
        ? and(eq(psalmVersions.psalmId, psalmId), eq(psalmVersions.id, versionId))
        : eq(psalmVersions.psalmId, psalmId),
    )

  if (rows.length === 0) {
    return NextResponse.json(
      { error: 'unknown psalm' },
      { status: 404, headers: { 'Cache-Control': 'no-store' } },
    )
  }

  // With no version named, prefer the recommended versification — the same
  // rule the psalm page follows. `Recommended` in `psalter_number` is the only
  // place the recommendation is recorded.
  const preferred =
    rows.find((r) => r.psalterNumber?.includes('Recommended')) ?? rows[0]!

  const labels = deriveStanzaLabels((preferred.lyrics ?? null) as StructuredLyrics | null)

  return NextResponse.json(
    {
      psalmId,
      versionId: preferred.id,
      stanzas: labels.map((l) => ({
        index: l.index,
        label: l.label,
        // The bare verse range the selector's boxes show: `1a`, `1b-2`.
        verseRange: l.verseRange,
        // The spans are what the selector's verse-range field resolves
        // against: a stanza carries the verses it holds, and the lettered
        // part of a verse that runs past the stanza boundary.
        spans: l.spans,
        firstVerse: l.firstVerse,
        lastVerse: l.lastVerse,
      })),
    },
    {
      headers: {
        'Cache-Control': 'private, max-age=0, must-revalidate',
      },
    },
  )
}
