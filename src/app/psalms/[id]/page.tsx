// Issue #82 Phase 2: T1 indefinite ISR for each psalm. generateStaticParams
// already pre-builds all 150 psalms at deploy; revalidate=false keeps the
// built copy until a revalidateTag('psalm-<id>') or production redeploy.
export const dynamic = 'force-static'
export const revalidate = false
import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { db } from '@/db'
import { psalms, psalmVersions } from '@/db/schema'
import { asc, eq } from 'drizzle-orm'
import {
  fetchPsalmDetail,
  getEditoriallyLinkedTuneIdsForPsalm,
  fetchPsalmListRows,
} from '@/db/queries/psalms'
import { fetchTunesByMeter, fetchTuneMelismaStatus, fetchPsalmVersionTuneTiers, enrichAlternateTunesToTuneRows, fetchTuneCount } from '@/db/queries/tunes'
import { SingingView } from '@/components/singing/SingingView'
import { parseSlug, deriveVersionSlug, stripStar, slugToDisplayTitle } from '@/lib/psalm-slugs'
import {
  isFirstVersionLabel,
  isSecondVersionLabel,
  resolveCanonicalVersion,
  resolveVersionForSlug,
} from '@/lib/canonical-psalm-version'
import { deriveTuneJpgPages } from '@/lib/tune-jpg-urls'
import { tuneNameToSlug } from '@/lib/tune-slug'
import { getPsalmNeighbors } from '@/lib/psalm-navigation'
import { stripDoubleMeterSuffix } from '@/lib/meter-abbrev'

interface PageProps {
  params: Promise<{ id: string }>
}

export async function generateStaticParams() {
  try {
  const rows = await db
    .select({ psalmId: psalms.id, psalterNumber: psalmVersions.psalterNumber })
    .from(psalms)
    .leftJoin(psalmVersions, eq(psalmVersions.psalmId, psalms.id))
    .orderBy(asc(psalms.id), asc(psalmVersions.id))

  const countById = new Map<number, number>()
  for (const row of rows) {
    if (row.psalmId) countById.set(row.psalmId, (countById.get(row.psalmId) ?? 0) + 1)
  }

  const slugs = new Set<string>()
  for (const row of rows) {
    if (!row.psalmId) continue
    const isMulti = (countById.get(row.psalmId) ?? 1) > 1
    const rawLabel = deriveVersionSlug(row.psalmId, row.psalterNumber, isMulti)
    slugs.add(stripStar(rawLabel))
    // Backward-compat numeric slug for multi-version psalms
    if (isMulti) slugs.add(String(row.psalmId))
  }

  return Array.from(slugs).map((slug) => ({ id: slug }))
  } catch { return [] }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { id: slug } = await params
  const parsed = parseSlug(slug)
  if (!parsed) return { title: `Psalm ${slug} | CPRC Psalter` }
  const { psalmId } = parsed
  const psalm = await fetchPsalmDetail(psalmId)
  const displayTitle = slugToDisplayTitle(slug)
  return {
    title: psalm?.bibleTitle
      ? `${psalm.bibleTitle} | CPRC Psalter`
      : `Psalm ${displayTitle} | CPRC Psalter`,
  }
}

export default async function PsalmPage({ params }: PageProps) {
  const { id: slug } = await params
  const parsed = parseSlug(slug)
  if (!parsed) notFound()

  const { psalmId, versionLetter, verseRange } = parsed
  if (!Number.isFinite(psalmId) || psalmId < 1 || psalmId > 150) notFound()

  const psalm = await fetchPsalmDetail(psalmId)
  if (!psalm) notFound()

  // Find the active version based on the slug. A slug with no version letter
  // (e.g. "/psalms/45") resolves to the psalm's canonical versification — the
  // recommended one. It used to resolve to the first version by id, which for
  // half the multi-version psalms is the one the Church did NOT recommend.
  // An explicit versification in the URL still wins: "/psalms/45a" is the
  // First Version whatever the recommendation says.
  const sortedVersions = psalm.psalmVersions.slice().sort((a, b) => a.id - b.id)
  const activeVersion = resolveVersionForSlug(sortedVersions, {
    psalmId,
    versionLetter,
    verseRange,
  })

  // Bug 2 (quick task 260717-mwv): drives the "please select a tune, this
  // versification is not recommended" messaging in SingingView when no tune
  // is active yet.
  //
  // "Recommended" here means "this is the psalm's canonical versification",
  // not "this label happens to carry the word Recommended". The two differ in
  // two cases: a psalm whose versifications carry no marker (the canonical one
  // is still the canonical one), and a psalm with no versifications at all —
  // Psalm 119's verse-range sections, which used to be flagged "not
  // recommended" and are not alternatives to each other at all.
  const canonicalVersion = resolveCanonicalVersion(sortedVersions)
  const isRecommendedVersion =
    sortedVersions.length <= 1 ||
    canonicalVersion == null ||
    canonicalVersion.id === activeVersion?.id

  // Derive primary tune from the active version
  const rawTune =
    activeVersion?.psalmVersionTunes.find((pvt) => pvt.isPrimary)?.tune ??
    activeVersion?.psalmVersionTunes[0]?.tune ??
    null
  const isPlaceholderTune = !!rawTune?.name?.toLowerCase().includes('aots')
  const primaryTuneRow = isPlaceholderTune ? null : rawTune

  // stripDoubleMeterSuffix: a psalm version's meter can carry a trailing " D" (e.g. "66 66 D" for
  // a doubled/DCM-style version), but a tune's meter may or may not (confirmed live: Psalm 143
  // Second Version is "66 66 D" and its primary tune I Need Thee is "66 66", while three tunes
  // carry "76 76 D"). The suffix states that the same tune is sung twice — it is not a different
  // metre — so it is stripped before the tune lookup. Without stripping, fetchTunesByMeter finds
  // zero matches for any Double-meter psalm (confirmed live: Psalm 143 Second Version showed "0
  // tunes" in the Sing view's tune picker before this fix — /precent's picker already stripped this
  // inline in SetDetail.tsx's handleTuneClick).
  //
  // The same rule decides whether the pair is a mismatch: isMeterMismatch() compares the two
  // normalised forms, so this pairing is not reported as a disagreement (issue #249). The lookup
  // keeps the raw case ("LM (long meter, 88 88)") because that is how the column stores it.
  const primaryMeter = stripDoubleMeterSuffix(activeVersion?.meter ?? rawTune?.meter ?? null)
  const rawAlternateTunes = primaryMeter ? await fetchTunesByMeter(primaryMeter) : []
  // Phase 16 R3: enrich to full TuneRow shape so TunePickerDialog (Mode A, the
  // precentor-style table) receives all the metadata fields it reads
  // (`inPrcaPsalter`, `recommendedPsalmIds`, `moods`, `weightedHistoricalFrequency`,
  // etc.). Without this the picker silently breaks the In-PRCA filter, psalm-
  // number search, default sort, "Recommended for this psalm" highlight, and
  // the Recommended Psalms + In PRCA columns. See db/queries/tunes.ts for the
  // full breakage list.
  const alternateTunes = await enrichAlternateTunesToTuneRows(rawAlternateTunes)
  // TSEL-01/D-13: per-psalm-version Backup/Historical tune ids for the tune-switcher sheet.
  // Mirrors src/app/psalms/[id]/study/page.tsx, which already does this for the Study tab.
  const tuneTiers = activeVersion ? await fetchPsalmVersionTuneTiers(activeVersion.id) : undefined
  // 2026-08-17: alternateTunes above is already meter-scoped (fetchTunesByMeter), so its length
  // isn't the true catalog size the tune-picker's count text needs — see TuneTable's
  // totalTuneCount doc.
  const totalTuneCount = await fetchTuneCount()

  // Wrap primaryTune in TuneOption (AlternateTune) shape — used uniformly by SingingView
  const primaryTune = primaryTuneRow
    ? await (async () => {
        const { staffPages, solfegePages } = deriveTuneJpgPages(primaryTuneRow.name)
        const melismaStatus = await fetchTuneMelismaStatus(primaryTuneRow.id)
        return {
          id: primaryTuneRow.id,
          name: primaryTuneRow.name,
          slug: tuneNameToSlug(primaryTuneRow.name),
          meter: primaryTuneRow.meter ?? null,
          abcNotation: primaryTuneRow.abcNotation ?? null,
          abcSatb: (primaryTuneRow as { abcSatb?: string | null }).abcSatb ?? null,
          scoreJpgUrl: staffPages[0] ?? primaryTuneRow.scoreJpgUrl ?? null,
          solfegeJpgUrl: solfegePages[0] ?? primaryTuneRow.solfegeJpgUrl ?? null,
          soundcloudUrl: primaryTuneRow.soundcloudUrl ?? null,
          youtubeUrl: primaryTuneRow.youtubeUrl ?? null,
          doubleLength: ((primaryTuneRow.meterVariant ?? []).includes('double_length')) as boolean,
          meterVariant: (primaryTuneRow.meterVariant ?? []) as string[],
          solfegeOcrText: (primaryTuneRow as { solfegeOcrText?: string | null }).solfegeOcrText ?? null,
          phraseShapeOverride: (primaryTuneRow as { phraseShapeOverride?: number[] | null }).phraseShapeOverride ?? null,
          melismaPositions: (primaryTuneRow as { melismaPositions?: number[][] | null }).melismaPositions ?? null,
          staffPages,
          solfegePages,
          melismaStatus,
          weightedHistoricalFrequency: primaryTuneRow.weightedHistoricalFrequency ?? 0,
          historicalUsageCount: primaryTuneRow.historicalUsageCount ?? 0,
        }
      })()
    : null

  // Compute sibling version slugs (only for a/b psalms, not Psalm 119 range sections)
  const allVersionsSorted = psalm.psalmVersions.slice().sort((a, b) => a.id - b.id)
  const hasABVersions = allVersionsSorted.some((v) => isFirstVersionLabel(v.psalterNumber)) &&
    allVersionsSorted.some((v) => isSecondVersionLabel(v.psalterNumber))
  const versionSiblings: { slug: string; displayLabel: string; isCurrent: boolean }[] =
    hasABVersions
      ? allVersionsSorted
          .map((v) => {
            const rawLabel = deriveVersionSlug(psalmId, v.psalterNumber, true)
            const siblingSlug = stripStar(rawLabel)
            const letter = siblingSlug.replace(String(psalmId), '')
            if (letter !== 'a' && letter !== 'b') return null
            return {
              slug: siblingSlug,
              displayLabel: rawLabel, // e.g. "55a*" or "55b"
              // "Current" is the versification being shown, not the URL. On
              // the bare numeric slug ("/psalms/45") the versification in
              // hand is the canonical one, so that is what is marked.
              isCurrent: v.id === activeVersion?.id,
            }
          })
          .filter((x): x is { slug: string; displayLabel: string; isCurrent: boolean } => x !== null)
      : []

  const editorialSet = await getEditoriallyLinkedTuneIdsForPsalm(psalmId)
  const psalmListRows = await fetchPsalmListRows()
  const { prev, next } = await getPsalmNeighbors(slug)

  const lyrics = activeVersion?.lyricsImportedRaw ?? ''
  const lyricsStructured = (activeVersion?.lyricsStructured ?? null) as
    | import('@/lib/lyrics-structured').StructuredLyrics
    | null
  const stanzaMeter = activeVersion?.meter ?? null

  // 260517-cm0 #3 — derive "N:start-end" range from psalterNumber so the topbar
  // can render e.g. "Ps 119:45-85" for individual Psalm 119 versifications.
  // psalterNumber values look like "119:45-85 (8)" or "119:1-8 (1)".
  const rangeMatch = activeVersion?.psalterNumber?.match(/^\d+:(\d+(?:-\d+)?)/) ?? null
  const versePartLabel = rangeMatch ? rangeMatch[1] : null

  return (
    <div className="max-w-4xl mx-auto">
      <SingingView
        psalm={psalm}
        subtitle={psalm?.bibleTitle ?? null}
        currentSlug={slug}
        prevSlug={prev}
        nextSlug={next}
        primaryTune={primaryTune}
        alternateTunes={alternateTunes}
        editoriallyLinkedTuneIds={Array.from(editorialSet)}
        tuneTiers={tuneTiers}
        totalTuneCount={totalTuneCount}
        meter={primaryMeter}
        stanzaMeter={stanzaMeter}
        lyrics={lyrics}
        lyricsStructured={lyricsStructured}
        psalmListRows={psalmListRows}
        studyHref={`/psalms/${slug}/study`}
        versePartLabel={versePartLabel}
        versionSiblings={versionSiblings}
        isRecommendedVersion={isRecommendedVersion}
        psalmVersionId={activeVersion?.id ?? null}
        showTuneFitReport
      />
    </div>
  )
}
