// @vitest-environment jsdom
import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { ChangelogMarkdown } from './ChangelogMarkdown'

describe('ChangelogMarkdown', () => {
  it('renders emphasis as emphasis', () => {
    const { container } = render(<ChangelogMarkdown body="**bold** and _italic_" />)
    expect(container.querySelector('strong')?.textContent).toBe('bold')
    expect(container.querySelector('em')?.textContent).toBe('italic')
  })

  it('renders a link as a link that opens in a new tab', () => {
    const { container } = render(<ChangelogMarkdown body="[the psalter](/psalms)" />)
    const link = container.querySelector('a')
    expect(link?.getAttribute('href')).toBe('/psalms')
    expect(link?.getAttribute('target')).toBe('_blank')
    expect(link?.getAttribute('rel')).toContain('noreferrer')
  })

  it('renders a list as a list', () => {
    const { container } = render(<ChangelogMarkdown body={'- one\n- two'} />)
    expect(container.querySelectorAll('li')).toHaveLength(2)
  })

  it('shows raw HTML as text, rather than rendering it', () => {
    const { container } = render(<ChangelogMarkdown body="<script>alert(1)</script>" />)
    expect(container.querySelector('script')).toBeNull()
    expect(container.textContent).toContain('<script>')
  })

  it('keeps the line breaks of a plain-text body', () => {
    const { container } = render(<ChangelogMarkdown body={'Line one\nLine two'} />)
    expect(container.querySelector('br')).not.toBeNull()
    expect(container.textContent).toContain('Line one')
    expect(container.textContent).toContain('Line two')
  })

  it('renders a heading as a heading', () => {
    const { container } = render(<ChangelogMarkdown body="## What changed" />)
    expect(container.querySelector('h2')?.textContent).toBe('What changed')
  })

  it('renders a table as a table', () => {
    const { container } = render(
      <ChangelogMarkdown body={'| a | b |\n| - | - |\n| 1 | 2 |'} />,
    )
    expect(container.querySelector('table')).not.toBeNull()
  })
})
