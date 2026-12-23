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
    viewMode: 'staff-split' as ViewMode,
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

// 2026-12-15 (singing/audio-sources): the "Score: Digital | Original scan"
// sub-toggle is RESTORED for issue #48. It is offered in the INLINE staff
// view — where live abcjs is what renders and the scanned sheet is the
// alternative. Staff split-leaf always renders the scan already
// (forceStaffJpgFallback in NotationRenderer.tsx), so there is nothing to
// switch between there and the row stays hidden.
describe('GearPopover — Score: Digital / Original scan row (restored 2026-12-15)', () => {
  it('is SHOWN in APPROVED INLINE Staff when a scan exists', () => {
    renderGearPopover({
      viewMode: 'staff',
      staffInlineApproved: true,
      originalScanAvailable: true,
    })
    expect(document.querySelector('[data-settings-sub="score-source"]')).not.toBeNull()
    expect(screen.getByRole('radio', { name: 'Digital' })).toBeTruthy()
    expect(screen.getByRole('radio', { name: 'Original scan' })).toBeTruthy()
  })

  it('is hidden in Staff Split-Leaf, which always renders the scan', () => {
    renderGearPopover({
      viewMode: 'staff-split',
      staffInlineApproved: true,
      originalScanAvailable: true,
    })
    expect(document.querySelector('[data-settings-sub="score-source"]')).toBeNull()
  })

  it('is hidden when the tune has no digital notation', () => {
    // The switch is between the DIGITAL notation and the scan, so a tune
    // with no digital notation has nothing to switch to.
    renderGearPopover({
      viewMode: 'staff',
      staffAvailable: false,
      staffInlineApproved: true,
      originalScanAvailable: true,
    })
    expect(document.querySelector('[data-settings-sub="score-source"]')).toBeNull()
  })

  it('is hidden when originalScanAvailable is false', () => {
    renderGearPopover({ viewMode: 'staff', originalScanAvailable: false })
    expect(document.querySelector('[data-settings-sub="score-source"]')).toBeNull()
  })

  it('is hidden in Lyrics Only view mode', () => {
    renderGearPopover({ viewMode: 'lyrics', originalScanAvailable: true })
    expect(document.querySelector('[data-settings-sub="score-source"]')).toBeNull()
  })

  it('is hidden in Solfège Split-Leaf', () => {
    renderGearPopover({ viewMode: 'solfege-split', originalScanAvailable: true })
    expect(document.querySelector('[data-settings-sub="score-source"]')).toBeNull()
  })

  it('is hidden in unapproved Inline Staff', () => {
    renderGearPopover({
      viewMode: 'staff',
      staffInlineApproved: false,
      originalScanAvailable: true,
    })
    expect(document.querySelector('[data-settings-sub="score-source"]')).toBeNull()
  })

  it('reflects the current source in the radio states', () => {
    renderGearPopover({
      viewMode: 'staff',
      staffInlineApproved: true,
      originalScanAvailable: true,
      showOriginal: true,
    })
    expect(screen.getByRole('radio', { name: 'Original scan' }).getAttribute('aria-checked')).toBe('true')
    expect(screen.getByRole('radio', { name: 'Digital' }).getAttribute('aria-checked')).toBe('false')
  })
})
