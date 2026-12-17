/**
 * changelog-body — the body of a post, for the places that need it as
 * something other than Markdown.
 *
 * The site renders a post's body as Markdown. The subscriber email cannot
 * — so the body is reduced to plain text before it is sent: emphasis
 * loses its markers, a link becomes "text (url)", and the words are
 * untouched. It is a reduction, not a parser: anything the rules do not
 * recognise is left exactly as it was written.
 */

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
