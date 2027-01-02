export const dynamic = 'force-dynamic'
import { notFound } from 'next/navigation'
import { db } from '@/db'
import { precentingSets, setItems } from '@/db/schema'
import { eq, asc } from 'drizzle-orm'
import {
  fetchPsalmDetail,
  getEditoriallyLinkedTuneIdsForPsalm,
  fetchPsalmListRows,
} from '@/db/queries/psalms'
import { fetchTunesByMeter, fetchTuneMelismaStatus, fetchPsalmVersionTuneTiers, enrichAlternateTunesToTuneRows, fetchTuneCount, type AlternateTune, type MelismaStatus } from '@/db/queries/tunes'
import { SingingView } from '@/components/singing/SingingView'
import { PrecentingBar } from '@/components/precent/PrecentingBar'
import { PRECENTING_BAR_HEIGHT } from '@/lib/precenting-bar'
import { deriveTuneJpgPages } from '@/lib/tune-jpg-urls'
import { tuneNameToSlug } from '@/lib/tune-slug'
import { deriveVersionSlug, stripStar } from '@/lib/psalm-slugs'
import {
  isFirstVersionLabel,
  isSecondVersionLabel,
  resolveCanonicalVersion,
} from '@/lib/canonical-psalm-version'
import { stripDoubleMeterSuffix } from '@/lib/meter-abbrev'

interface PageProps {
  params: Promise<{ id: string; pos: string }>
}

export default async function PrecentSingPage({ params }: PageProps) {
  const { id, pos } = await params
  const setId = parseInt(id)
  const position = parseInt(pos) - 1   // 1-based URL → 0-based index

  if (isNaN(setId) || isNaN(position) || position < 0) notFound()

  const set = await db.query.precentingSets.findFirst({
    where: eq(precentingSets.id, setId),
    with: { setItems: { orderBy: [asc(setItems.position)] } },
  })
  if (!set || !set.setItems[position]) notFound()

  const item = set.setItems[position]
  const total = set.setItems.length

  // Replicate /psalms/[id]/page.tsx data-fetch pipeline using item.psalmId
  const psalm = await fetchPsalmDetail(item.psalmId)
  if (!psalm) notFound()

  // Active version selection — prefer psalmVersionId if set (e.g. version b
  // from paste), else the psalm's canonical (recommended) versification. The
  // fallback used to be the first version by id, which for half the
  // multi-version psalms is the text the Church did NOT recommend.
  // A precentor's explicit choice is never rewritten.
  const sortedVersions = psalm.psalmVersions.slice().sort((a, b) => a.id - b.id)
  const canonicalVersion = resolveCanonicalVersion(sortedVersions)
  const activeVersion = (item.psalmVersionId
    ? sortedVersions.find((v) => v.id === item.psalmVersionId) ?? canonicalVersion ?? sortedVersions[0]
    : canonicalVersion ?? sortedVersions[0]) ?? null

  // Bug 2 (quick task 260717-mwv): drives the "please select a tune, this
  // versification is not recommended" messaging in SingingView when no tune
  // is active yet.
  //
  // "Recommended" here means "this is the psalm's canonical versification",
  // exactly as on the psalm page — not "this label happens to carry the word
  // Recommended". The two differ in two cases: a psalm whose versifications
  // carry no marker (the canonical one is still the canonical one), and a
  // psalm with no versifications at all — Psalm 119's verse-range sections,
  // which are parts of one text, not alternatives to each other, and were
  // flagged "not recommended" here for every one of the 22 sections.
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

  // stripDoubleMeterSuffix: see the matching note in src/app/psalms/[id]/page.tsx — a psalm
  // version's meter can carry a trailing " D" that tunes.meter never does, so an un-stripped
  // fetchTunesByMeter finds zero matches for any Double-meter psalm.
  const primaryMeter = stripDoubleMeterSuffix(activeVersion?.meter ?? rawTune?.meter ?? null)
  const rawAlternateTunes = primaryMeter ? await fetchTunesByMeter(primaryMeter) : []
  // 2026-08-16 (Sing-view picker parity): enrich to full TuneRow shape so
  // SingingView's tune switcher — now TunePickerDialog's Mode A / full
  // TuneTable, same as /precent's own picker and the Study tab — has the
  // metadata fields it reads (inPrcaPsalter, recommendedPsalmIds, moods,
  // etc.). Mirrors /psalms/[id]/page.tsx; without this the Mood/RP#/PRCA#/
  // Famous Hymn/In PRCA columns silently render blank on this route only.
  const enrichedAlternateTunes = await enrichAlternateTunesToTuneRows(rawAlternateTunes)
  const alternateTunes = enrichedAlternateTunes.map((t) => ({
    ...t,
    scoreJpgUrl: t.staffPages[0] ?? t.scoreJpgUrl,
    solfegeJpgUrl: t.solfegePages[0] ?? t.solfegeJpgUrl,
  }))
  // TSEL-01/D-13: per-psalm-version Backup/Historical tune ids for the tune-switcher sheet.
  // Mirrors src/app/psalms/[id]/study/page.tsx, which already does this for the Study tab.
  const tuneTiers = activeVersion ? await fetchPsalmVersionTuneTiers(activeVersion.id) : undefined
  // 2026-08-17: alternateTunes above is already meter-scoped, so its length isn't the true
  // catalog size the tune-picker's count text needs — see TuneTable's totalTuneCount doc.
  const totalTuneCount = await fetchTuneCount()

  // Tune override: if item.tuneId is set, prefer the assigned tune as primaryTune
  let primaryTune: AlternateTune | null = null
  // buildTuneOption (below) has no join to tuneMelismaDecisions — only
  // fetchTunesByMeter's per-meter batch fetch does. Track whether primaryTune
  // came from buildTuneOption so we backfill its REAL status afterward
  // (buildTuneOption defaults melismaStatus to null, not undefined, so an
  // "is undefined" check would never fire — this flag is the correct guard).
  let primaryTuneNeedsMelismaStatus = false

  if (item.tuneId) {
    // Find the assigned tune in alternateTunes (same meter) or use the tune row directly
    const assignedInAlternates = alternateTunes.find((t) => t.id === item.tuneId)
    if (assignedInAlternates) {
      primaryTune = assignedInAlternates
    } else {
      // Tune is outside the psalm's default meter — fetch it from the DB via set item tune relation
      // Fallback: still use the psalm's default tune
      primaryTune = primaryTuneRow ? buildTuneOption(primaryTuneRow) : null
      primaryTuneNeedsMelismaStatus = !!primaryTune
    }
  } else {
    primaryTune = primaryTuneRow ? buildTuneOption(primaryTuneRow) : null
    primaryTuneNeedsMelismaStatus = !!primaryTune
  }

  if (primaryTune && primaryTuneNeedsMelismaStatus) {
    primaryTune = { ...primaryTune, melismaStatus: await fetchTuneMelismaStatus(primaryTune.id) }
  }

  const editorialSet = await getEditoriallyLinkedTuneIdsForPsalm(psalm.id)
  const psalmListRows = await fetchPsalmListRows()

  const lyrics = activeVersion?.lyricsImportedRaw ?? ''
  const lyricsStructured = (activeVersion?.lyricsStructured ?? null) as
    | import('@/lib/lyrics-structured').StructuredLyrics
    | null
  const stanzaMeter = activeVersion?.meter ?? null

  // Derive "N:start-end" range label from psalterNumber (same as PsalmPage)
  const rangeMatch = activeVersion?.psalterNumber?.match(/^\d+:(\d+(?:-\d+)?)/) ?? null
  const versePartLabel = rangeMatch ? rangeMatch[1] : null

  const allVersionsSorted = psalm.psalmVersions.slice().sort((a, b) => a.id - b.id)
  const hasABVersions = allVersionsSorted.some((v) => isFirstVersionLabel(v.psalterNumber)) &&
    allVersionsSorted.some((v) => isSecondVersionLabel(v.psalterNumber))
  const versionSiblings: { slug: string; displayLabel: string; isCurrent: boolean }[] =
    hasABVersions
      ? allVersionsSorted
          .map((v) => {
            const rawLabel = deriveVersionSlug(psalm.id, v.psalterNumber, true)
            const siblingSlug = stripStar(rawLabel)
            const letter = siblingSlug.replace(String(psalm.id), '')
            if (letter !== 'a' && letter !== 'b') return null
            return {
              slug: siblingSlug,
              displayLabel: rawLabel,
              isCurrent: v.id === activeVersion?.id,
            }
          })
          .filter((x): x is { slug: string; displayLabel: string; isCurrent: boolean } => x !== null)
      : []

  const precentingPrevHref = position > 0 ? `/precent/${setId}/sing/${position}` : null
  const precentingNextHref = position + 1 < total ? `/precent/${setId}/sing/${position + 2}` : null

  return (
    // The precenting bar is chrome stacked above the sing view's top bar,
    // and the sing view's region is a fixed height that subtracts the
    // chrome above it. This wrapper carries the bar's height into that
    // arithmetic as `--psalter-precent-inset`.
    //
    // `display: contents` keeps the layout exactly as it was: the wrapper
    // generates no box, so the bar and the sing view stay siblings in the
    // flow, and only the custom property they inherit is new. (Custom
    // properties inherit through the element tree, not the box tree, so
    // `display: contents` costs the inheritance nothing.)
    <div
      className="contents"
      style={{ '--psalter-precent-inset': `${PRECENTING_BAR_HEIGHT}px` } as React.CSSProperties}
    >
      <PrecentingBar setId={setId} pos={position + 1} total={total} />
      <SingingView
        psalm={psalm}
        currentSlug={String(psalm.id)}
        prevSlug={null}
        nextSlug={null}
        primaryTune={primaryTune}
        alternateTunes={alternateTunes}
        editoriallyLinkedTuneIds={Array.from(editorialSet)}
        tuneTiers={tuneTiers}
        totalTuneCount={totalTuneCount}
        meter={primaryMeter}
        stanzaMeter={stanzaMeter}
        lyrics={lyrics}
        lyricsStructured={lyricsStructured}
        subtitle={psalm.bibleTitle ?? null}
        psalmListRows={psalmListRows}
        studyHref={`/psalms/${psalm.id}/study`}
        versePartLabel={versePartLabel}
        precentingPrevHref={precentingPrevHref}
        precentingNextHref={precentingNextHref}
        precentingVerseRange={item.verseRange ?? null}
        versionSiblings={versionSiblings}
        isRecommendedVersion={isRecommendedVersion}
        // Issue #325: the reader's own library is keyed to the psalm
        // VERSIFICATION, so the precenting surface has to say which one it
        // is showing.
        psalmVersionId={activeVersion?.id ?? null}
      />
    </div>
  )
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function buildTuneOption(tune: Record<string, any>): AlternateTune {
  const { staffPages, solfegePages } = deriveTuneJpgPages(tune.name as string)
  return {
    id: tune.id as number,
    name: tune.name as string,
    slug: tuneNameToSlug(tune.name as string),
    meter: (tune.meter ?? null) as string | null,
    abcNotation: (tune.abcNotation ?? null) as string | null,
    abcSatb: (tune.abcSatb ?? null) as string | null,
    scoreJpgUrl: (staffPages[0] ?? tune.scoreJpgUrl ?? null) as string | null,
    solfegeJpgUrl: (solfegePages[0] ?? tune.solfegeJpgUrl ?? null) as string | null,
    soundcloudUrl: (tune.soundcloudUrl ?? null) as string | null,
    youtubeUrl: (tune.youtubeUrl ?? null) as string | null,
    doubleLength: ((tune.meterVariant ?? []).includes('double_length')) as boolean,
    meterVariant: (tune.meterVariant ?? []) as string[],
    solfegeOcrText: (tune.solfegeOcrText ?? null) as string | null,
    melismaPositions: (tune.melismaPositions ?? null) as number[][] | null,
    // WR-04: phraseShapeOverride added to the shared AlternateTune type.
    phraseShapeOverride: (tune.phraseShapeOverride ?? null) as number[] | null,
    staffPages,
    solfegePages,
    melismaStatus: (tune.melismaStatus ?? null) as MelismaStatus | null,
    weightedHistoricalFrequency: (tune.weightedHistoricalFrequency ?? 0) as number,
    historicalUsageCount: (tune.historicalUsageCount ?? 0) as number,
  }
}
