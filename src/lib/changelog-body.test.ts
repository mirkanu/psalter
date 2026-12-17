import { describe, it, expect } from 'vitest'
import {
  firstBodyParagraph,
  isSingleParagraphBody,
  markdownToPlainText,
} from './changelog-body'

describe('firstBodyParagraph', () => {
  it('returns the first paragraph of a body', () => {
    expect(firstBodyParagraph('First para.\n\nSecond para.')).toBe('First para.')
  })

  it('returns the whole body when it is one paragraph', () => {
    expect(firstBodyParagraph('Only para.')).toBe('Only para.')
  })

  it('tolerates whitespace around the blank line', () => {
    expect(firstBodyParagraph('First.\n  \nSecond.')).toBe('First.')
  })

  it('returns an empty string for an empty body', () => {
    expect(firstBodyParagraph('   ')).toBe('')
  })

  it('keeps the Markdown of the first paragraph whole', () => {
    expect(firstBodyParagraph('**bold** first.\n\nSecond.')).toBe('**bold** first.')
  })
})

describe('isSingleParagraphBody', () => {
  it('is true for a one-paragraph body', () => {
    expect(isSingleParagraphBody('Only para.')).toBe(true)
  })

  it('is false for a body with more than one paragraph', () => {
    expect(isSingleParagraphBody('First.\n\nSecond.')).toBe(false)
  })

  it('is true for an empty body', () => {
    expect(isSingleParagraphBody('')).toBe(true)
  })
})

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
