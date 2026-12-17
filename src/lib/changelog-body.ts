/**
 * changelog-body — the parts of a post's body the site needs outside the
 * renderer.
 *
 * The body is Markdown. Two things are wanted from it elsewhere: the first
 * paragraph, for the teaser a folded (Minor) post shows, and whether the
 * body is one paragraph — in which case there is nothing to fold.
 *
 * A Markdown paragraph is a block of text separated from the next by a
 * blank line, so the split is on blank lines. The block is returned whole:
 * it is clamped by CSS rather than cut in the text, so that the Markdown is
 * never truncated mid-syntax (a link cut in half is not a link).
 */

/** The first paragraph of a Markdown body, or the whole body if it has one. */
export function firstBodyParagraph(body: string): string {
  const trimmed = body.trim()
  if (!trimmed) return ''
  const [first] = trimmed.split(/\n\s*\n/)
  return (first ?? trimmed).trim()
}

/**
 * Whether a body is a single paragraph — and so has nothing to fold away.
 */
export function isSingleParagraphBody(body: string): boolean {
  const trimmed = body.trim()
  if (!trimmed) return true
  return firstBodyParagraph(trimmed) === trimmed
}

/**
 * The body as plain text, for the email.
 *
 * The email is plain text and HTML with the body's line breaks preserved —
 * it cannot render Markdown, so the markers would reach the subscriber as
 * asterisks. This removes them: emphasis loses its markers, a link becomes
 * "text (url)", and a heading loses its hashes. The words are untouched.
 *
 * It is a reduction, not a parser: anything the rules do not recognise is
 * left exactly as it was written.
 */
export function markdownToPlainText(body: string): string {
  return body
    // A link: the text, then the address in brackets.
    .replace(/\[([^\]]*)\]\(([^)\s]+)\)/g, '$1 ($2)')
    // Emphasis: bold, italic, bold-italic.
    .replace(/\*\*\*([^*]+)\*\*\*/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/__([^_]+)__/g, '$1')
    .replace(/_([^_]+)_/g, '$1')
    // Inline code.
    .replace(/`([^`]+)`/g, '$1')
    // A heading: the hashes go, the words stay.
    .replace(/^#{1,6}\s+/gm, '')
    // A bullet: the hyphen becomes a bullet.
    .replace(/^\s*[-*+]\s+/gm, '\u2022 ')
}
