// @vitest-environment jsdom
// The page counter's name.
//
// The counter in the bottom bar and in the renderer's pagination groups
// counts *pages* of three stanzas, not stanzas — a psalm of six stanzas has
// two pages. It was called "Stanza x/y", which named the wrong thing. It now
// reads "Page x/y".
//
// The contract:
//   1. The bottom bar's counter reads "Page x / y".
//   2. No counter still reads as a count of stanzas.
import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, cleanup, screen } from '@testing-library/react'
import { GlassBottomBar } from '@/components/singing/GlassBottomBar'
import { StanzaDotIndicator } from '@/components/singing/StanzaDotIndicator'

afterEach(() => {
  cleanup()
})

describe('the page counter', () => {
  it('reads "Page x / y" in the bottom bar', () => {
    render(
      <GlassBottomBar
        value={14}
        onValueChange={vi.fn()}
        currentStanza={2}
        totalStanzas={4}
        isPlaying={false}
        playerOpen={false}
        onPlayToggle={vi.fn()}
        onGearOpen={vi.fn()}
      />,
    )
    const indicator = document.querySelector('[data-stanzas-indicator]')
    expect(indicator?.textContent).toContain('Page')
    expect(indicator?.textContent).not.toContain('Stanza')
  })

  it('names the page in the floating indicator\'s accessibility label', () => {
    render(<StanzaDotIndicator current={2} total={4} />)
    expect(screen.getByLabelText('Page 2 of 4')).toBeTruthy()
  })
})
