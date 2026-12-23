// @vitest-environment jsdom
/**
 * The syllable split in the sing view's lyrics — issue #309.
 *
 * The sing view's settings menu owns the choice; this checks that it reaches
 * the lyrics of every sing view except the inline staff, which prints the
 * syllables under the notes and is unaffected either way.
 */
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import { NotationRenderer } from '@/components/notation/NotationRenderer'
import type { ViewMode } from '@/components/notation/NotationRenderer'
import type { StructuredLyrics } from '@/lib/lyrics-structured'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))

afterEach(() => {
  cleanup()
})

// jsdom has no ResizeObserver, and the inline staff's player measures itself
// with one.
if (typeof window !== 'undefined' && !window.ResizeObserver) {
  window.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
}

const lyricsStructured: StructuredLyrics = [
  {
    index: 0,
    lines: [
      { text: "The Lord's my shepherd, I'll not want.", bibleVerseRef: 1 },
      { text: 'He makes me down to lie', bibleVerseRef: 2 },
      { text: 'In pastures green: he leadeth me' },
      { text: 'the quiet waters by.' },
    ],
  },
]

const baseRendererProps = {
  showLyrics: true,
  lyrics: "The Lord's my shepherd, I'll not want.",
  lyricsStructured,
  stanzaMeter: 'CM',
  tuneMeter: 'CM',
  abc: '',
  tuneName: 'Crimond',
  scoreJpgUrl: null,
  solfegeJpgUrl: null,
  soundcloudUrl: null,
  youtubeUrl: null,
  doubleLength: false,
} as const

function lyricLines(container: HTMLElement): string[] {
  return Array.from(container.querySelectorAll('.verse-text')).map((el) => el.textContent ?? '')
}

describe('NotationRenderer — the syllable split in the lyrics', () => {
  for (const viewMode of ['lyrics', 'legacy', 'staff-split', 'solfege-split'] as ViewMode[]) {
    it(`splits the lyrics in the ${viewMode} view when the split is on`, () => {
      const { container } = render(
        <NotationRenderer {...baseRendererProps} viewMode={viewMode} showLyricsSyllables />,
      )
      const lines = lyricLines(container)
      expect(lines.length).toBeGreaterThan(0)
      expect(lines[0]).toContain('shep-herd')
    })

    it(`leaves the lyrics whole in the ${viewMode} view when the split is off`, () => {
      const { container } = render(
        <NotationRenderer {...baseRendererProps} viewMode={viewMode} />,
      )
      const lines = lyricLines(container)
      expect(lines.length).toBeGreaterThan(0)
      expect(lines[0]).toBe("The Lord's my shepherd, I'll not want.")
    })
  }

  it('does not touch the inline staff, which prints the syllables under the notes', () => {
    const { container } = render(
      <NotationRenderer {...baseRendererProps} viewMode="staff" showLyricsSyllables />,
    )
    // The inline staff renders the lyrics as `w:` lines inside the notation,
    // so no lyric block is printed at all — and the split changes nothing.
    expect(lyricLines(container)).toHaveLength(0)
  })
})
