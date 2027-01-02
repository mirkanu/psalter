'use client'
import React, { useMemo, useState, useRef, useEffect } from "react"
import { useRouter } from "next/navigation"
import { Search, X, ChevronDown, ChevronUp, Download } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger } from "@/components/ui/select"
import { Checkbox } from "@/components/ui/checkbox"
import { PsalmNumberBox } from "./PsalmNumberBox"
import { buildSnippet, mergePsalmSearchResults, type PsalmSearchHit } from "@/lib/search-utils"
import { verseRangeToLetter } from "@/lib/psalm-slugs"
import { readSkipStanzaSelector } from "@/lib/stanza-selector-preference"
import type { ReaderMarks } from "@/components/reader/useReaderMarks"

export interface PsalmRow {
  id: number
  versionId: number | null
  displayLabel: string
  slug: string
  firstLine: string | null
  meter: string | null
  kjvExcerpt: string | null
  recommendedTune?: string | null
  /**
   * True when this row is the RECOMMENDED versification of a multi-version
   * psalm. There is no `is_recommended` column — the marker lives only in
   * `psalm_versions.psalter_number` free text ("50 (First Version, Recommended)"),
   * the same source of truth `deriveVersionSlug` uses for the `*` in displayLabel.
   * Optional so existing PsalmRow literals keep type-checking.
   */
  isRecommended?: boolean
}

const BOOKS = [
  { num: 'I',   range: '1–41',   start: 1,   end: 41,  sectionId: 'book-1' },
  { num: 'II',  range: '42–72',  start: 42,  end: 72,  sectionId: 'book-2' },
  { num: 'III', range: '73–89',  start: 73,  end: 89,  sectionId: 'book-3' },
  { num: 'IV',  range: '90–106', start: 90,  end: 106, sectionId: 'book-4' },
  { num: 'V',   range: '107–150',start: 107, end: 150, sectionId: 'book-5' },
] as const

// Scrolls to a book section whether the grid is rendered on the full /psalms
// page (window scrolls) or inside a modal's own overflow-y-auto container
// (the window doesn't scroll there — the modal's inner div does).
function scrollToSection(sectionId: string) {
  const el = document.getElementById(sectionId)
  if (!el) return
  const header = document.getElementById('psalms-sticky-header')
  const headerH = header ? header.offsetHeight : 80

  let scrollParent: HTMLElement | null = el.parentElement
  while (scrollParent) {
    const overflowY = window.getComputedStyle(scrollParent).overflowY
    if (overflowY === 'auto' || overflowY === 'scroll') break
    scrollParent = scrollParent.parentElement
  }

  if (scrollParent) {
    const top = scrollParent.scrollTop + el.getBoundingClientRect().top - scrollParent.getBoundingClientRect().top - headerH - 8
    scrollParent.scrollTo({ top, behavior: 'smooth' })
  } else {
    const top = window.scrollY + el.getBoundingClientRect().top - 56 - headerH - 8
    window.scrollTo({ top, behavior: 'smooth' })
  }
}

function exportCsv(psalms: PsalmRow[]) {
  const headers = ['Psalm #', 'First Line', 'Meter', 'Recommended Tune']
  const rows = psalms.map((p) => [
    p.displayLabel,
    p.firstLine ?? '',
    p.meter ?? '',
    p.recommendedTune ?? '',
  ])
  const csv = [headers, ...rows]
    .map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(','))
    .join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'cprc-psalms.csv'
  a.click()
  URL.revokeObjectURL(url)
}

interface PsalmListingGridProps {
  psalms: PsalmRow[]
  onSelect?: (psalm: PsalmRow) => void
  hideExport?: boolean
  /**
   * The reader's own marks on the psalms — issue #339.
   *
   * The listing is statically rendered and edge-cached, so the marks are
   * fetched in the browser and handed in here. `null` means there are none:
   * a visitor who is not signed in, or a surface that does not fetch them.
   */
  readerMarks?: ReaderMarks | null
  /**
   * Where the grid's selection leads, when it leads anywhere.
   *
   * `onSelect` is used by all three modes of the modal picker, and only one of
   * them navigates — the other two record a value and close. Returning `null`
   * (or omitting the prop) means "this selection does not navigate", and the
   * tile then prefetches nothing, because prefetching a page nobody is going
   * to visit is a request the visitor did not ask for.
   */
  selectionHref?: (psalm: PsalmRow) => string | null
  /**
   * Opens the Stanza Selector for a psalm before the psalm is opened.
   *
   * The tile stays a link — the psalm pages are crawlable through it — and
   * the click is intercepted instead of navigating. A modified click
   * (middle-click, ctrl-click) is left to the browser.
   */
  onSelectWithStanzas?: (psalm: PsalmRow) => void
  /**
   * The URL whose response lists a psalm's stanzas, when the surface stands
   * the Stanza Selector between the tap and the psalm.
   *
   * The data is warmed on the pointer signal, alongside the psalm's own route
   * payload. It is separate from `onSelectWithStanzas` because a surface may
   * warm the data without intercepting the click — the sing view's psalm
   * picker opens the selector itself, and only wants the data ready.
   */
  stanzaDataHref?: (psalm: PsalmRow) => string | null
}

export function PsalmListingGrid({ psalms, onSelect, hideExport, readerMarks = null, selectionHref, onSelectWithStanzas, stanzaDataHref }: PsalmListingGridProps) {
  const [query, setQuery] = useState('')
  // PSEL-01: session-only, deliberately NOT persisted across mounts — every fresh
  // mount (reload, re-navigation, or a freshly opened PsalmPickerModal) must start
  // with all multi-version groups collapsed.
  const [expandedIds, setExpandedIds] = useState<Record<number, boolean>>({})
  // Phase 15.1 hydration fix (POLISH-03): read all 5 persisted keys in a single
  // batched effect instead of 5 separate per-key hooks. Eliminates 4 of the 5
  // useEffect+JSON.parse round-trips on first paint — the dominant contributor
  // to the ~2.5s scripting cost on /psalms. Default values are unchanged.
  const [persisted, setPersisted] = useState<{
    advancedOpen: boolean
    showFirstLine: boolean
    showMeter: boolean
    showRecommendedTune: boolean
    meterFilter: string
    // Issue #339: the reader's own marks on the psalms. They are on by
    // default — the operator asked for the listing to show them — and the
    // panel is where a reader turns them off.
    showFavourites: boolean
    showNotes: boolean
    showOwnTunes: boolean
  }>({
    advancedOpen: false,
    showFirstLine: false,
    showMeter: false,
    showRecommendedTune: false,
    meterFilter: 'all',
    showFavourites: true,
    showNotes: true,
    showOwnTunes: true,
  })
  // Gap 1 (12-VERIFICATION.md): the SSR-safe default for `isNarrowViewport`
  // is `false`. Phase 15.1 (POLISH-03): the matchMedia listener is now deferred
  // until hydration completes — `hydrated` is the signal that the first render
  // has finished and it's safe to install the listener (which avoids throwing in
  // jsdom/SSR environments where `window.matchMedia` is undefined).
  const [isNarrowViewport, setIsNarrowViewport] = useState(false)
  const hydratedRef = useRef(false)
  const [hydrated, setHydrated] = useState(false)
  useEffect(() => {
    if (typeof window === 'undefined') return
    let nextAdvancedOpen = false
    let nextShowFirstLine = false
    let nextShowMeter = false
    let nextShowRecommendedTune = false
    let nextMeterFilter = 'all'
    let nextShowFavourites = true
    let nextShowNotes = true
    let nextShowOwnTunes = true
    try {
      const a = localStorage.getItem('psalms.advancedOpen'); if (a !== null) nextAdvancedOpen = JSON.parse(a) as boolean
    } catch {}
    try {
      const b = localStorage.getItem('psalms.showFirstLine'); if (b !== null) nextShowFirstLine = JSON.parse(b) as boolean
    } catch {}
    try {
      const c = localStorage.getItem('psalms.showMeter'); if (c !== null) nextShowMeter = JSON.parse(c) as boolean
    } catch {}
    try {
      const d = localStorage.getItem('psalms.showRecommendedTune'); if (d !== null) nextShowRecommendedTune = JSON.parse(d) as boolean
    } catch {}
    try {
      const e = localStorage.getItem('psalms.meterFilter'); if (e !== null) nextMeterFilter = JSON.parse(e) as string
    } catch {}
    try {
      const f = localStorage.getItem('psalms.showFavourites'); if (f !== null) nextShowFavourites = JSON.parse(f) as boolean
    } catch {}
    try {
      const g = localStorage.getItem('psalms.showNotes'); if (g !== null) nextShowNotes = JSON.parse(g) as boolean
    } catch {}
    try {
      const h = localStorage.getItem('psalms.showOwnTunes'); if (h !== null) nextShowOwnTunes = JSON.parse(h) as boolean
    } catch {}
    setPersisted({
      advancedOpen: nextAdvancedOpen,
      showFirstLine: nextShowFirstLine,
      showMeter: nextShowMeter,
      showRecommendedTune: nextShowRecommendedTune,
      meterFilter: nextMeterFilter,
      showFavourites: nextShowFavourites,
      showNotes: nextShowNotes,
      showOwnTunes: nextShowOwnTunes,
    })
    hydratedRef.current = true
    setHydrated(true)
  }, [])

  function updatePersisted<K extends keyof typeof persisted>(
    key: K,
    value: (typeof persisted)[K],
  ) {
    setPersisted((prev) => ({ ...prev, [key]: value }))
    if (hydratedRef.current && typeof window !== 'undefined') {
      try { localStorage.setItem(`psalms.${key}`, JSON.stringify(value)) } catch {}
    }
  }

  const advancedOpen = persisted.advancedOpen
  const showFirstLine = persisted.showFirstLine
  const showMeter = persisted.showMeter
  const showRecommendedTune = persisted.showRecommendedTune
  const meterFilter = persisted.meterFilter
  const showFavourites = persisted.showFavourites
  const showNotes = persisted.showNotes
  const showOwnTunes = persisted.showOwnTunes

  // The reader's marks, as sets — the listing asks about every tile, and
  // an array would be searched for each of them.
  const markedFavourites = useMemo(() => new Set(readerMarks?.favourites ?? []), [readerMarks])
  const markedNotes = useMemo(() => new Set(readerMarks?.notes ?? []), [readerMarks])
  const markedOwnTunes = useMemo(() => new Set(readerMarks?.ownTunes ?? []), [readerMarks])

  /**
   * The marks to draw on a tile, if any.
   *
   * Each kind is drawn only if the reader has asked for it in the
   * Advanced Filters panel.
   *
   * @param psalm the psalm
   * @returns the marks, or nothing
   */
  function marksOf(psalm: PsalmRow) {
    if (!readerMarks || psalm.versionId == null) return undefined
    const favourite = showFavourites && markedFavourites.has(psalm.versionId)
    const note = showNotes && markedNotes.has(psalm.versionId)
    const ownTune = showOwnTunes && markedOwnTunes.has(psalm.versionId)
    if (!favourite && !note && !ownTune) return undefined
    return { favourite, note, ownTune }
  }

  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()

  // Gap 1 (12-VERIFICATION.md): a single-line input cannot wrap its placeholder, and the full hint is
  // wider than the usable text area on a narrow phone (~176px at a 320px viewport), so use shorter copy
  // below `sm`. Phase 15.1 (POLISH-03): the matchMedia listener is now deferred until hydration completes
  // — initial paint (and SSR) always shows the long string, no mismatch.
  useEffect(() => {
    if (!hydrated) return
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 639px)')
    setIsNarrowViewport(mq.matches)
    const handler = (e: MediaQueryListEvent) => setIsNarrowViewport(e.matches)
    mq.addEventListener('change', handler)
    return () => mq.removeEventListener('change', handler)
  }, [hydrated])
  const searchPlaceholder = isNarrowViewport
    ? 'Number or keyword…'
    : 'Search by psalm number or keyword…'

  useEffect(() => {
    if (!hydratedRef.current) return
    if (typeof window !== 'undefined' && window.innerWidth >= 768) {
      inputRef.current?.focus()
    }
  }, [])

  const trimmedQuery = query.trim()
  const isNumeric = /^\d+$/.test(trimmedQuery)

  // Issue #154: the listing's own search only knows the first line and a
  // 120-character KJV excerpt, so a word from a later verse found nothing.
  // The site's search endpoint already matches the whole text, so the
  // listing asks it — debounced, and only for a keyword (a number means a
  // psalm number, and the listing handles that itself).
  //
  // The local results are shown while the request is in flight, and the
  // request is aborted when the query changes, so a slow answer for an old
  // query cannot replace the answer for the current one.
  const [textHits, setTextHits] = useState<PsalmSearchHit[]>([])
  useEffect(() => {
    if (!hydratedRef.current) return
    if (!trimmedQuery || isNumeric || trimmedQuery.length < 2) {
      setTextHits([])
      return
    }
    const controller = new AbortController()
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/search?q=${encodeURIComponent(trimmedQuery)}&scope=psalms`,
          { signal: controller.signal },
        )
        if (!res.ok) return
        // The query may have changed while the request was in flight: an
        // answer for an older query must never replace the current one.
        if (controller.signal.aborted) return
        const data = (await res.json()) as {
          results?: Array<{
            type?: string
            id?: number
            versionId?: number | null
            snippet?: string | null
          }>
        }
        const hits: PsalmSearchHit[] = (data.results ?? [])
          .filter((r) => r.type === 'psalm')
          .map((r) => ({
            id: r.id ?? 0,
            versionId: r.versionId ?? null,
            snippet: r.snippet ?? null,
          }))
        if (controller.signal.aborted) return
        setTextHits(hits)
      } catch {
        // Aborted, or the network failed: the local results stand.
      }
    }, 250)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [trimmedQuery, isNumeric])

  // Phase 15.1 (POLISH-03): skip the FIRST render's setSelectedIndex — the initial state is
  // already 0, so the first-run is a wasted re-render. After hydration completes the dep
  // array still drives subsequent resets (meterFilter changing, query changing, etc.).
  const isFirstRenderRef = useRef(true)
  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false
      return
    }
    setSelectedIndex(0)
  }, [trimmedQuery, meterFilter])

  const meters = useMemo(() => {
    const unique = Array.from(
      new Set(psalms.map((p) => p.meter).filter((m): m is string => Boolean(m)))
    )
    return unique.sort()
  }, [psalms])

  const filteredPsalms = useMemo(() => {
    const meterFiltered = meterFilter === 'all'
      ? psalms
      : psalms.filter((p) => p.meter === meterFilter)

    if (!trimmedQuery) {
      return meterFiltered.map((p) => ({ ...p, snippet: null as string | null }))
    }

    if (isNumeric) {
      const target = parseInt(trimmedQuery, 10)
      return [...meterFiltered]
        .sort((a, b) => Math.abs(a.id - target) - Math.abs(b.id - target))
        .map((p) => ({ ...p, snippet: null as string | null }))
    }

    const lowerQuery = trimmedQuery.toLowerCase()
    const withMatch = meterFiltered
      .map((p) => {
        const firstLineSnippet = buildSnippet(p.firstLine, trimmedQuery)
        const kjvSnippet = buildSnippet(p.kjvExcerpt, trimmedQuery)
        const snippet = firstLineSnippet ?? kjvSnippet
        const fl = p.firstLine?.toLowerCase() ?? ''
        const relevance = (!lowerQuery.includes(' ') && fl.split(/\s+/).includes(lowerQuery)) ? 0
          : fl.includes(lowerQuery) ? 1
          : 2
        return { ...p, snippet, relevance }
      })
      .filter((p) => p.snippet !== null)
      .sort((a, b) => a.relevance - b.relevance)

    const localRows = withMatch.map(({ relevance: _r, ...p }) => p)

    // Issue #154: add the matches that live deeper in a psalm's text — the
    // server found them, the listing could not.
    if (textHits.length === 0) return localRows
    const rowsByVersionId = new Map<number | null, (typeof localRows)[number]>(
      meterFiltered.map((p) => [p.versionId, { ...p, snippet: null }]),
    )
    return mergePsalmSearchResults(localRows, textHits, rowsByVersionId)
  }, [psalms, trimmedQuery, isNumeric, meterFilter, textHits])

  const clampedIndex = Math.min(selectedIndex, Math.max(0, filteredPsalms.length - 1))
  const selectedPsalm = filteredPsalms[clampedIndex] ?? null

  /**
   * The URL whose response lists a psalm's stanzas — the data the Stanza
   * Selector needs before it can show them. It is warmed on the pointer
   * signal, alongside the psalm's own route payload.
   *
   * The caller may name its own URL (the sing view's psalm picker does, so
   * that the data is warmed for a surface that opens the selector itself);
   * otherwise the standard one is used.
   */
  function stanzasDataHref(psalm: PsalmRow): string | null {
    if (stanzaDataHref) return stanzaDataHref(psalm)
    if (!onSelectWithStanzas) return null
    const version = psalm.versionId ? `?version=${psalm.versionId}` : ''
    return `/api/psalms/${psalm.id}/stanzas${version}`
  }

  /**
   * A tap on a psalm tile, when the Stanza Selector stands between the tap
   * and the psalm.
   *
   * A modified click — middle-click, ctrl-click, cmd-click — is the
   * browser's: those open the psalm in a new tab or a new window, which is
   * exactly what a link is for, and they are left alone.
   *
   * A visitor who has chosen to skip the selector gets the psalm directly,
   * which is what the preference is for.
   */
  function handleStanzaTap(event: React.MouseEvent<HTMLAnchorElement>, psalm: PsalmRow) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
    if (event.button !== 0) return
    if (readSkipStanzaSelector()) return

    event.preventDefault()
    onSelectWithStanzas?.(psalm)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter' && selectedPsalm) {
      if (onSelect) { onSelect(selectedPsalm); return }
      router.push(`/psalms/${selectedPsalm.slug}`)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex(i => Math.min(i + 1, filteredPsalms.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex(i => Math.max(i - 1, 0))
    }
  }

  const hasAdvancedFilter = showFirstLine || showMeter || showRecommendedTune || meterFilter !== 'all'

  useEffect(() => {
    if (!hydratedRef.current) return
    if (hasAdvancedFilter) updatePersisted('advancedOpen', true)
  }, [hasAdvancedFilter]) // eslint-disable-line react-hooks/exhaustive-deps

  function clearAdvanced() {
    updatePersisted('showFirstLine', false)
    updatePersisted('showMeter', false)
    updatePersisted('showRecommendedTune', false)
    updatePersisted('meterFilter', 'all')
    // The marks are on by default, so clearing everything puts them back.
    updatePersisted('showFavourites', true)
    updatePersisted('showNotes', true)
    updatePersisted('showOwnTunes', true)
    updatePersisted('advancedOpen', false)
  }

  const hasExpanded = showFirstLine || showRecommendedTune || (trimmedQuery.length > 0 && !isNumeric)
  // Gap 4a: "Show meter" alone used to jump straight to the 7rem column set, which on a 390px phone left
  // only 2 columns of ~155px each holding one small number. A meter-only box needs a middle size, not the
  // full first-line/snippet width. All three classes are written out in full so Tailwind JIT emits them.
  const gridCols = hasExpanded
    ? "grid-cols-[repeat(auto-fill,minmax(7rem,1fr))]"
    : showMeter
      ? "grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))]"
      : "grid-cols-[repeat(auto-fill,minmax(3.5rem,1fr))]"

  // Show book sections only when there's no active search or filter
  const isGrouped = !trimmedQuery && meterFilter === 'all'

  // PSEL-03: the fixed Book I–V tabs (w-6, fixed right-0, tabs-off:hidden) only exist in the grouped view,
  // where the results bar and grid wrapper both reserve the same 40px gutter whenever the tabs are shown.
  // The sticky header must land on the same content-right edge. The full-page branch already bleeds with
  // `-mx-4 pl-4`, so it needs 16px + 40px = pr-14, reverting to pr-4 (its original padding) at `tabs-off:`
  // — i.e. once the viewport is both wide (>=768px) AND tall (>=600px) and the tabs are hidden (Gap 2,
  // D-GAP2 option-a: a landscape phone is wide but short, so it keeps its tabs and its gutter).
  const stickyRightPad = hideExport
    ? (isGrouped ? 'pr-10 tabs-off:pr-0' : '')
    : (isGrouped ? 'pr-14 tabs-off:pr-4' : 'pr-4')

  function renderGrid(rows: typeof filteredPsalms) {
    return (
      <div className={`grid ${gridCols} gap-2`}>
        {rows.map((psalm, idx) => (
          <PsalmNumberBox
            key={psalm.slug}
            psalm={psalm}
            isTopResult={trimmedQuery.length > 0 && idx === clampedIndex}
            showFirstLine={showFirstLine}
            showMeter={showMeter}
            showRecommendedTune={showRecommendedTune}
            marks={marksOf(psalm)}
            snippet={psalm.snippet ?? null}
            query={trimmedQuery}
            onClick={onSelect ? () => onSelect(psalm) : undefined}
            prefetchHref={onSelect ? (selectionHref?.(psalm) ?? null) : null}
            onLinkClick={onSelectWithStanzas ? (event) => handleStanzaTap(event, psalm) : undefined}
            prefetchDataHref={stanzasDataHref(psalm)}
          />
        ))}
      </div>
    )
  }

  // Grouped book view: collapses multi-variant psalms (119 stanzas, 50a/50b, etc.)
  // into a single toggle box; expanded panel uses col-span-full to stay in-grid flow.
  function renderBookGrid(bookPsalms: typeof filteredPsalms) {
    const groups: { id: number; entries: typeof filteredPsalms }[] = []
    for (const psalm of bookPsalms) {
      const last = groups[groups.length - 1]
      if (last && last.id === psalm.id) {
        last.entries.push(psalm)
      } else {
        groups.push({ id: psalm.id, entries: [psalm] })
      }
    }

    const items: React.ReactNode[] = []
    for (const { id, entries } of groups) {
      if (entries.length === 1) {
        items.push(
          <PsalmNumberBox
            key={entries[0].slug}
            psalm={entries[0]}
            isTopResult={false}
            showFirstLine={showFirstLine}
            showMeter={showMeter}
            showRecommendedTune={showRecommendedTune}
            marks={marksOf(entries[0])}
            snippet={entries[0].snippet ?? null}
            query={trimmedQuery}
            onClick={onSelect ? () => onSelect(entries[0]) : undefined}
            prefetchHref={onSelect ? (selectionHref?.(entries[0]) ?? null) : null}
            onLinkClick={onSelectWithStanzas ? (event) => handleStanzaTap(event, entries[0]) : undefined}
            prefetchDataHref={stanzasDataHref(entries[0])}
          />
        )
      } else {
        const isExpanded = !!expandedIds[id]
        const toggle = () => setExpandedIds(isExpanded ? { [id]: false } : { [id]: true })
        items.push(
          <button
            key={`toggle-${id}`}
            data-version-toggle={id}
            onClick={toggle}
            className={[
              "rounded-lg hover:border-primary active:bg-muted active:scale-[0.98] transition-all duration-75",
              "flex items-center justify-center relative min-w-[44px] h-12 md:h-14",
              isExpanded ? "bg-primary/5 border-primary border-2" : "bg-card border border-border",
            ].join(' ')}
            aria-expanded={isExpanded}
            title={`Psalm ${id} – tap to expand`}
          >
            <span className="text-xs font-semibold font-mono tabular-nums text-foreground leading-tight text-center">
              {id}
            </span>
            {isExpanded
              ? <ChevronUp className="absolute bottom-1 right-1 h-2.5 w-2.5 text-muted-foreground" />
              : <ChevronDown className="absolute bottom-1 right-1 h-2.5 w-2.5 text-muted-foreground" />}
          </button>
        )
        if (isExpanded) {
          const is119 = id === 119
          items.push(
            <div key={`panel-${id}`} data-expanded-panel={id} className="col-span-full mt-1 mb-1 rounded-xl border border-border bg-muted/40 px-3 pt-2.5 pb-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2.5">
                {is119 ? 'Psalm 119, verses:' : `Psalm ${id}`}
              </p>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2">
                {entries.map((psalm) => {
                  // Psalm 119 stanzas: append the alphabetic stanza letter so the
                  // box reads "1-8 (a)" instead of just "1-8". Other psalms pass
                  // through unchanged.
                  let displayLabel = psalm.displayLabel
                  if (is119) {
                    const stripped = displayLabel.replace(/^119:/, '')
                    const letter = verseRangeToLetter(stripped)
                    displayLabel = letter ? `${stripped} (${letter})` : stripped
                  }
                  return (
                    <PsalmNumberBox
                      key={psalm.slug}
                      psalm={{ ...psalm, displayLabel }}
                      isTopResult={false}
                      showFirstLine={showFirstLine}
                      // Gap 3: an expanded group always shows each version's meter — that is the whole point of
                      // opening it — regardless of the Advanced Filters "Show meter" preference.
                      showMeter={true}
                      showRecommendedTune={showRecommendedTune}
                      marks={marksOf(psalm)}
                      snippet={psalm.snippet ?? null}
                      query={trimmedQuery}
                      onClick={onSelect ? () => onSelect(psalm) : undefined}
                      prefetchHref={onSelect ? (selectionHref?.(psalm) ?? null) : null}
                      onLinkClick={onSelectWithStanzas ? (event) => handleStanzaTap(event, psalm) : undefined}
                      prefetchDataHref={stanzasDataHref(psalm)}
                    />
                  )
                })}
              </div>
              {!is119 && entries.some(p => p.displayLabel.endsWith('*')) && (
                <p className="text-[10px] text-muted-foreground mt-2">* recommended</p>
              )}
            </div>
          )
        }
      }
    }

    return <div className={`grid ${gridCols} gap-2`}>{items}</div>
  }

  return (
    <div className="space-y-4">
      <div
        id="psalms-sticky-header"
        className={[
          hideExport
            ? "sticky top-0 z-20 bg-background pb-2 space-y-2"
            : "sticky psalter-below-header z-20 bg-background py-2 -mx-4 pl-4 space-y-2",
          stickyRightPad,
        ].filter(Boolean).join(' ')}
      >
        {/* Search bar */}
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={searchPlaceholder}
            aria-label="Search psalms"
            className="pl-9 pr-9 w-full placeholder:text-xs sm:placeholder:text-sm"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground active:bg-muted active:translate-y-px transition-all duration-75"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Advanced Filters toggle */}
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => updatePersisted('advancedOpen', !advancedOpen)}
            aria-expanded={advancedOpen}
            aria-controls="advanced-panel"
            className="text-sm font-normal px-0 hover:bg-transparent"
          >
            Advanced Filters
            {advancedOpen
              ? <ChevronUp className="h-4 w-4 ml-1" />
              : <ChevronDown className="h-4 w-4 ml-1" />}
          </Button>

          {advancedOpen && (
            <div
              id="advanced-panel"
              className="mt-2 bg-muted rounded-lg px-4 py-3 flex flex-wrap gap-6 items-center"
            >
              <div className="flex items-center gap-2">
                <Checkbox
                  id="show-first-line"
                  checked={showFirstLine}
                  onCheckedChange={(v) => updatePersisted('showFirstLine', !!v)}
                />
                <label htmlFor="show-first-line" className="text-sm cursor-pointer">
                  Show first line
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="show-meter"
                  checked={showMeter}
                  onCheckedChange={(v) => updatePersisted('showMeter', !!v)}
                />
                <label htmlFor="show-meter" className="text-sm cursor-pointer">
                  Show meter
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="show-recommended-tune"
                  checked={showRecommendedTune}
                  onCheckedChange={(v) => updatePersisted('showRecommendedTune', !!v)}
                />
                <label htmlFor="show-recommended-tune" className="text-sm cursor-pointer">
                  Show recommended tune
                </label>
              </div>
              {/* Issue #339: the reader's own marks on the psalms. They are
                  on by default — the operator asked for the listing to show
                  them — and these turn them off. */}
              <div className="flex items-center gap-2">
                <Checkbox
                  id="show-favourites"
                  checked={showFavourites}
                  onCheckedChange={(v) => updatePersisted('showFavourites', !!v)}
                />
                <label htmlFor="show-favourites" className="text-sm cursor-pointer">
                  Show favourites
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="show-notes"
                  checked={showNotes}
                  onCheckedChange={(v) => updatePersisted('showNotes', !!v)}
                />
                <label htmlFor="show-notes" className="text-sm cursor-pointer">
                  Show notes
                </label>
              </div>
              <div className="flex items-center gap-2">
                <Checkbox
                  id="show-own-tunes"
                  checked={showOwnTunes}
                  onCheckedChange={(v) => updatePersisted('showOwnTunes', !!v)}
                />
                <label htmlFor="show-own-tunes" className="text-sm cursor-pointer">
                  Show my tunes
                </label>
              </div>
              <Select
                value={meterFilter}
                onValueChange={(v) => updatePersisted('meterFilter', v ?? 'all')}
              >
                <SelectTrigger className="w-40" aria-label="Filter by meter">
                  <span className="truncate">
                    {meterFilter === 'all' ? 'All Meters' : meterFilter}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Meters</SelectItem>
                  {meters.map((m) => (
                    <SelectItem key={m} value={m}>{m}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {hasAdvancedFilter && (
                <Button variant="ghost" size="sm" onClick={clearAdvanced} className="text-sm gap-1 ml-auto">
                  <X className="h-3 w-3" />
                  Clear all
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Results bar with download */}
      <div className={`flex items-center justify-between gap-2 ${isGrouped ? 'pr-10 tabs-off:pr-0' : ''}`}>
        <p className="text-sm text-muted-foreground">
          {filteredPsalms.length} {filteredPsalms.length === 1 ? 'versification' : 'versifications'}
        </p>
        {!hideExport && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => exportCsv(psalms)}
            className="gap-1.5 text-sm"
          >
            <Download className="h-3.5 w-3.5" />
            Download CSV
          </Button>
        )}
      </div>

      {/* Psalm grid / grouped sections */}
      {filteredPsalms.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <p className="text-lg font-medium">No psalms found</p>
          <p className="text-sm mt-1">Try a different keyword or clear the search.</p>
        </div>
      ) : isGrouped ? (
        <div className="relative pr-10 tabs-off:pr-0">
          {/* Vertical book tabs — fixed right side (of the page, or of the enclosing modal); hidden only
              once the viewport is both wide and tall (see `tabs-off` custom-variant in globals.css). */}
          <div className="fixed right-0 top-1/2 -translate-y-1/2 z-20 flex flex-col gap-px tabs-off:hidden">
            {BOOKS.map((book) => (
              <button
                key={book.sectionId}
                onClick={() => scrollToSection(book.sectionId)}
                className="bg-background/95 border border-r-0 border-border rounded-l-md text-muted-foreground hover:text-foreground hover:bg-muted active:bg-muted active:translate-y-px transition-all duration-75 flex items-center justify-center overflow-hidden w-6 h-14"
              >
                <span className="text-[9px] font-mono whitespace-nowrap rotate-90 block">{book.range}</span>
              </button>
            ))}
          </div>

          {/* Book sections */}
          {BOOKS.map((book) => {
            const bookPsalms = filteredPsalms.filter((p) => p.id >= book.start && p.id <= book.end)
            if (bookPsalms.length === 0) return null
            return (
              <div key={book.sectionId} id={book.sectionId} className="mb-2 scroll-mt-28">
                <div className="flex items-center gap-3 mb-3 mt-6 first:mt-0">
                  <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground whitespace-nowrap">
                    Book {book.num}
                  </span>
                  <div className="flex-1 border-t border-border" />
                  <span className="text-xs text-muted-foreground font-mono whitespace-nowrap">{book.range}</span>
                </div>
                {renderBookGrid(bookPsalms)}
              </div>
            )
          })}
        </div>
      ) : (
        renderGrid(filteredPsalms)
      )}
    </div>
  )
}
