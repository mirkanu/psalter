'use client'

import Link from '@/components/Link'
import { Heart, Music4, NotebookPen } from 'lucide-react'
import { renderSnippet } from "@/lib/search-utils"
import { abbreviateMeter } from "@/lib/meter-abbrev"
import { useTapImminentPrefetch } from "@/lib/use-tap-imminent-prefetch"

interface PsalmNumberBoxProps {
  psalm: {
    id: number
    displayLabel: string
    slug: string
    firstLine: string | null
    meter: string | null
    recommendedTune?: string | null
    snippet?: string | null
  }
  isTopResult: boolean
  showFirstLine: boolean
  showMeter: boolean
  showRecommendedTune?: boolean
  /**
   * The reader's own marks on this psalm — issue #339.
   *
   * The three are the heart (the reader marked the psalm as a favourite),
   * the note (the reader wrote about the psalm) and the tune (the reader
   * keeps a tune of their own for it). They are drawn in the tile's
   * corner, and they do not change the tile's size.
   */
  marks?: {
    favourite?: boolean
    note?: boolean
    ownTune?: boolean
  }
  snippet: string | null
  query: string
  className?: string
  onClick?: () => void
  /**
   * Intercepts the tile's own link click, without replacing the link.
   *
   * The Stanza Selector opens *before* a psalm, so a tap on a psalm tile in
   * the listing must not navigate. The tile stays a link — the psalm pages
   * are crawlable through it — and the click is intercepted instead.
   *
   * The handler receives the raw event so it can let a modified click
   * (middle-click, ctrl-click) through to the browser, which is what a link
   * is for.
   */
  onLinkClick?: (event: React.MouseEvent<HTMLAnchorElement>) => void
  /**
   * The route the `onClick` selection leads to, when it leads anywhere.
   *
   * The link form always knows its own href, so it needs no hint. The button
   * form does not: the same button shape is used by all three modes of the
   * modal picker, and only one of them navigates. Prefetching a page nobody is
   * going to visit is a request the visitor did not ask for, so the caller
   * says where the selection goes — and says nothing when it goes nowhere.
   */
  prefetchHref?: string | null
  /**
   * A second thing to warm alongside the route — the data the Stanza Selector
   * needs before it can list that psalm's stanzas.
   */
  prefetchDataHref?: string | null
}

function formatLabel(label: string): string {
  return label
}

// Long labels need a smaller font to fit on mobile
function labelSizeClass(label: string): string {
  if (label.length > 8) return 'text-[9px]'
  if (label.length > 5) return 'text-[10px]'
  return 'text-xs'
}

export function PsalmNumberBox({ psalm, isTopResult, showFirstLine, showMeter, showRecommendedTune, marks, snippet, query, className, onClick, onLinkClick, prefetchHref, prefetchDataHref }: PsalmNumberBoxProps) {
  const meterLabel = showMeter ? abbreviateMeter(psalm.meter) : null
  // The link form knows where it goes; the button form has to be told. Only
  // one of the two can be true for a given render, but the hook cannot be
  // conditional, so the target is computed first and the hook is called once.
  const linkHref = `/psalms/${psalm.slug}`
  const prefetchTarget = onClick ? (prefetchHref ?? null) : linkHref
  const { onPointerDown, onFocus } = useTapImminentPrefetch(prefetchTarget, {
    dataHref: prefetchDataHref ?? null,
  })
  // Gap 4b: a displayed meter must occupy real layout space. The old compact branch painted it in an
  // absolutely positioned span, which contributes zero height, so the box could never grow and the text
  // landed on top of the psalm number. Any box that shows a meter now uses the flow-layout branch.
  const hasContent = showFirstLine || showRecommendedTune || !!snippet || !!meterLabel
  const isHighlighted = isTopResult && query.length > 0
  const label = formatLabel(psalm.displayLabel)
  const sizeClass = labelSizeClass(label)

  const baseClasses = [
    "block rounded-lg relative",
    "hover:border-primary active:bg-muted active:scale-[0.98] transition-all duration-75",
    hasContent
      ? "flex flex-col py-2 px-2 min-h-[44px] min-w-[44px]"
      : `flex items-center justify-center min-w-[44px] h-12 md:h-14${className ? ` ${className}` : ''}`,
    isHighlighted
      ? "bg-primary/5 border-primary border-2"
      : "bg-card border border-border",
  ].join(' ')

  const inner = hasContent ? (
    <>
      <div className="flex items-start justify-between w-full">
        <span className={`${sizeClass} font-semibold font-mono tabular-nums text-foreground leading-none shrink-0`}>
          {label}
        </span>
        {meterLabel && (
          <span data-meter className="text-[10px] text-muted-foreground leading-tight pt-0.5 pl-1 text-right min-w-0 break-words">
            {meterLabel}
          </span>
        )}
      </div>
      {snippet ? (
        <span data-snippet className="text-xs text-muted-foreground mt-0.5 leading-snug self-start line-clamp-3">
          {renderSnippet(snippet, query)}
        </span>
      ) : showFirstLine && psalm.firstLine ? (
        <span className="text-xs text-muted-foreground mt-0.5 leading-snug self-start line-clamp-2">
          {psalm.firstLine}
        </span>
      ) : null}
      {showRecommendedTune && psalm.recommendedTune && (
        <span className="text-[10px] text-primary/80 mt-1 leading-none self-start line-clamp-1">
          {psalm.recommendedTune}
        </span>
      )}
    </>
  ) : (
    <>
      <span className={`${sizeClass} font-semibold font-mono tabular-nums text-foreground text-center leading-tight`}>
        {label}
      </span>
    </>
  )

  /**
   * The reader's own marks on this psalm — issue #339.
   *
   * They sit in the tile's bottom-right corner, over the tile, so the
   * tile's size is the same as every other tile's and the grid stays even.
   * Each carries its own name, because an icon alone says nothing to a
   * screen reader.
   */
  const markIcons = marks && (marks.favourite || marks.note || marks.ownTune) ? (
    <span className="absolute bottom-1 right-1 flex items-center gap-0.5 pointer-events-none">
      {marks.favourite && (
        <Heart
          className="h-2.5 w-2.5 text-primary"
          fill="currentColor"
          aria-label="You marked this psalm as a favourite"
          role="img"
        />
      )}
      {marks.note && (
        <NotebookPen
          className="h-2.5 w-2.5 text-muted-foreground"
          aria-label="You have a note on this psalm"
          role="img"
        />
      )}
      {marks.ownTune && (
        <Music4
          className="h-2.5 w-2.5 text-muted-foreground"
          aria-label="You keep a tune of your own for this psalm"
          role="img"
        />
      )}
    </span>
  ) : null

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        onPointerDown={onPointerDown}
        onFocus={onFocus}
        className={baseClasses}
        aria-label={`Psalm ${label}`}
        aria-current={isHighlighted ? "true" : undefined}
        data-psalm-box
      >
        {inner}
        {markIcons}
      </button>
    )
  }

  return (
    <Link
      href={linkHref}
      onPointerDown={onPointerDown}
      onFocus={onFocus}
      onClick={onLinkClick}
      className={baseClasses}
      aria-label={`Psalm ${label}`}
      aria-current={isHighlighted ? "true" : undefined}
      data-psalm-box
    >
      {inner}
      {markIcons}
    </Link>
  )
}
