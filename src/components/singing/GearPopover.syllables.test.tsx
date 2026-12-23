// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'
import { GearPopover } from './GearPopover'
import type { ViewMode } from '@/components/notation/NotationRenderer'

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))

afterEach(() => {
  cleanup()
})

function renderGearPopover(overrides: Partial<React.ComponentProps<typeof GearPopover>> = {}) {
  const defaultProps: React.ComponentProps<typeof GearPopover> = {
    open: true,
    onOpenChange: vi.fn(),
    viewMode: 'lyrics' as ViewMode,
    onViewModeChange: vi.fn(),
    studyHref: '/study',
    onRestartTour: vi.fn(),
    showLyricsOption: true,
    staffAvailable: true,
    solfegeInlineAvailable: false,
    solfegeSplitAvailable: true,
    staffInlineApproved: true,
    hasActiveTune: true,
    onRequestTuneSelection: vi.fn(),
    originalScanAvailable: true,
    showOriginal: false,
    onShowOriginalChange: vi.fn(),
    lyricsSyllables: false,
    onLyricsSyllablesChange: vi.fn(),
  }
  return render(<GearPopover {...defaultProps} {...overrides} />)
}

/**
 * The syllable split in the lyrics — the sing view's bottom-right settings
 * menu, issue #309.
 */
describe('GearPopover — the Syllables row', () => {
  it('is offered in the Lyrics view, and says which way it is set', () => {
    renderGearPopover({ viewMode: 'lyrics', lyricsSyllables: false })
    const row = document.querySelector('[data-settings-sub="lyrics-syllables"]')
    expect(row).not.toBeNull()
    expect(screen.getByRole('radio', { name: 'Syllables off' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'Syllables on' }).getAttribute('aria-checked')).toBe('false')
  })

  it('shows the split as chosen when it is on', () => {
    renderGearPopover({ viewMode: 'lyrics', lyricsSyllables: true })
    expect(screen.getByRole('radio', { name: 'Syllables on' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'Syllables off' }).getAttribute('aria-checked')).toBe('false')
  })

  it('turns the split on and off when it is tapped', () => {
    const onChange = vi.fn()
    renderGearPopover({ viewMode: 'lyrics', onLyricsSyllablesChange: onChange })
    screen.getByRole('radio', { name: 'Syllables on' }).click()
    expect(onChange).toHaveBeenCalledWith(true)
    screen.getByRole('radio', { name: 'Syllables off' }).click()
    expect(onChange).toHaveBeenCalledWith(false)
  })

  it('is NOT offered in the inline staff, which prints the syllables under the notes', () => {
    renderGearPopover({ viewMode: 'staff' })
    expect(document.querySelector('[data-settings-sub="lyrics-syllables"]')).toBeNull()
  })

  it('is offered in every other sing view', () => {
    for (const viewMode of ['lyrics', 'legacy', 'staff-split', 'solfege-split'] as ViewMode[]) {
      cleanup()
      renderGearPopover({ viewMode })
      expect(document.querySelector('[data-settings-sub="lyrics-syllables"]')).not.toBeNull()
    }
  })
})
