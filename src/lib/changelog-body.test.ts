import { describe, it, expect } from 'vitest'
import { markdownToPlainText } from './changelog-body'

describe('markdownToPlainText', () => {
  it('removes the emphasis markers and keeps the words', () => {
    expect(markdownToPlainText('**bold** and _italic_')).toBe('bold and italic')
  })

  it('turns a link into text and its address', () => {
    expect(markdownToPlainText('See [the psalter](/psalms).')).toBe('See the psalter (/psalms).')
  })

  it('removes the hashes of a heading', () => {
    expect(markdownToPlainText('## What changed')).toBe('What changed')
  })

  it('turns a list marker into a bullet', () => {
    expect(markdownToPlainText('- one\n- two')).toBe('\u2022 one\n\u2022 two')
  })

  it('leaves plain text alone', () => {
    expect(markdownToPlainText('Nothing to do here.')).toBe('Nothing to do here.')
  })
})
