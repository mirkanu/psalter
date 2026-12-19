'use client'

import { useCallback, useState } from 'react'
import { useRouter, usePathname, useSearchParams } from 'next/navigation'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { TuneScoreSection } from '@/components/TuneScoreSection'
import type { CoreNotationProps } from '@/lib/notation-renderer-props'

export interface TunePageVersionEntry {
  psalmVersionId: number
  id: number
  bibleTitle: string | null
  firstLine: string | null
  slug: string
  displayLabel: string
  isPrimary: boolean
}

export interface TunePagePsalmForMeter {
  id: number
  bibleTitle: string | null
  firstLine: string | null
  lyricsImportedRaw: string | null
}

export type TunePageTab = 'details' | 'notation'

export interface TunePageTabsProps {
  tuneName: string
  tuneId: number
  meter: string | null
  moods: string[]
  numberIn1979RpPsalter: number | null
  numInPrcaPsalter: number | null
  hasFamousHymn: boolean
  famousHymn: string | null
  precentingComment: string | null
  /** Server-built core props from buildNotationRendererProps() — JSON-serialisable, no callbacks. */
  notationProps: CoreNotationProps
  /** Issue #15: when false, hide the Notation tab so non-Approved tunes
   *  cannot render staff/solfege artwork on /tunes/[slug]. */
  isApproved: boolean
  staffPages: string[]
  solfegePages: string[]
}

function parseTab(value: string | null): TunePageTab {
  return value === 'notation' ? 'notation' : 'details'
}

// Match the exact TabsList + TabsTrigger class string used on /psalms/[slug]
// (PsalmTabs.tsx desktop layout) so /tunes/[slug] is visually indistinguishable
// from the existing tabbed surface.
//
// Issue #170: the strip is now a segmented control — a filled, rounded
// container with an inset selected segment — so it reads as a tab strip on a
// phone, not as a row of plain text. The 3px active underline is kept: it is
// the one signal the current design already gets right, and it reads well on
// the desktop strip.
const TAB_TRIGGER_CLASS =
  'rounded-md border-b-[3px] border-b-transparent data-[active]:border-b-foreground data-[active]:text-foreground'

// The panel the selected tab controls. Base UI unmounts hidden panels, so this
// is a treatment of the panel region itself, not a comparison between panels.
const TAB_PANEL_CLASS =
  'rounded-lg border border-border bg-muted/30 p-4 sm:p-6'

export function TunePageTabs(props: TunePageTabsProps) {
  const {
    tuneName,
    meter,
    moods,
    numberIn1979RpPsalter,
    numInPrcaPsalter,
    hasFamousHymn,
    famousHymn,
    precentingComment,
    notationProps,
    isApproved,
    staffPages,
    solfegePages,
  } = props

  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()
  // Issue #15 (revised): the Notation tab is always rendered now (so JPEGs
  // are visible for non-Approved tunes). ?tab=notation deep links are honoured
  // for every tune. Default to Details when the URL omits ?tab= (matches
  // current behaviour on /psalms/[slug]'s Study tab).
  const [activeTab, setActiveTab] = useState<TunePageTab>(() =>
    parseTab(searchParams.get('tab')),
  )

  const handleTabChange = useCallback(
    (value: string) => {
      const next = parseTab(value)
      setActiveTab(next)
      router.replace(`${pathname}?tab=${next}`, { scroll: false })
    },
    [router, pathname],
  )

  const hasMetadata =
    moods.length > 0 ||
    !!numberIn1979RpPsalter ||
    !!numInPrcaPsalter ||
    !!precentingComment ||
    (hasFamousHymn && !!famousHymn)

  return (
    <Tabs value={activeTab} onValueChange={handleTabChange}>
      <TabsList className="flex flex-wrap h-auto gap-1 mb-6 rounded-lg bg-muted p-1 border border-border">
        <TabsTrigger value="details" className={TAB_TRIGGER_CLASS}>
          Details
        </TabsTrigger>
        {/* Issue #15 (revised): Notation tab is ALWAYS rendered so JPEGs
            remain visible for non-Approved tunes. The page passes
            hideAbc: !isApproved to buildNotationRendererProps, which
            suppresses the digital abc staff when the tune is not
            approved; NotationRenderer (tunePageMode) then falls back to
            staff-split / solfege-split JPEG leaf mode. */}
        <TabsTrigger value="notation" className={TAB_TRIGGER_CLASS}>
          Notation
        </TabsTrigger>
      </TabsList>

        <TabsContent value="details" className={`space-y-8 ${TAB_PANEL_CLASS}`}>
          {hasMetadata && (
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-2 text-sm">
              {moods.length > 0 && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 shrink-0">Mood</span>
                  <span>{moods.join(', ')}</span>
                </div>
              )}
              {numberIn1979RpPsalter && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 shrink-0">RP Psalter (1979)</span>
                  <span>#{numberIn1979RpPsalter}</span>
                </div>
              )}
              {numInPrcaPsalter && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 shrink-0">PR Psalter</span>
                  <span>#{numInPrcaPsalter}</span>
                </div>
              )}
              {hasFamousHymn && famousHymn && (
                <div className="flex gap-2">
                  <span className="text-muted-foreground w-36 shrink-0">Famous hymn</span>
                  <span>{famousHymn}</span>
                </div>
              )}
              {precentingComment && (
                <div className="flex gap-2 sm:col-span-2">
                  <span className="text-muted-foreground w-36 shrink-0">Precenting notes</span>
                  <span className="text-foreground">{precentingComment}</span>
                </div>
              )}
            </section>
          )}
        </TabsContent>

        <TabsContent value="notation" className={`space-y-6 ${TAB_PANEL_CLASS}`}>
          {/* Notation tab — simplified version of /psalms/[slug]'s main Sing view:
              NotationRendererClient (via TuneScoreSection) emits the Staff/Solfège
              toggle (tunePageMode suppresses A+/A-, Stanza nav, fullscreen, and the
              bottom Play/Key/BPM bar — see buildNotationRendererProps' tunePageMode
              option) followed by the score. Always rendered regardless of whether
              this tune has digital abc — NotationRenderer's own tunePageMode JPG
              fallback (staff-split / solfege-split) and "not available" message
              cover the no-abc and no-image cases, so a single component handles
              every tune instead of branching into a separate TuneDetailClient
              fallback (removed 2026-08-16 — it duplicated the audio player that
              now lives above the tabs). Audio lives ABOVE the tabs
              (see /tunes/[slug]/page.tsx), not inside this tab — Phase 16 R3
              user spec. For non-Approved tunes the page additionally passes
              hideAbc: true so the live abcjs staff is suppressed but the JPEGs
              still display (issue #15 revised 2026-09-20). */}
          <TuneScoreSection
            notationProps={notationProps}
            staffPages={staffPages}
            solfegePages={solfegePages}
          />
        </TabsContent>
    </Tabs>
  )
}
