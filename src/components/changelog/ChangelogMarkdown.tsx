import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { remarkBreaksOutsideLists } from '@/lib/remark-breaks-outside-lists'

/**
 * A changelog post's body, rendered as Markdown.
 *
 * Markdown rather than a rich-text editor: the body stays the text the
 * admin typed, in the column it already lives in, and the syntax is a few
 * characters of punctuation rather than a box that stores the result of an
 * editing session.
 *
 * **Safety.** `react-markdown` builds React elements; it never hands a
 * string to the browser as HTML, and it escapes raw HTML unless a plugin
 * explicitly allows it. A body containing `<script>` shows the script as
 * text — so admin-authored content cannot become markup it was not, without
 * a sanitiser having to be trusted.
 *
 * **Line breaks.** A single newline is a line break — inside an ordinary
 * paragraph — so the bodies written before this change read exactly as they
 * did. Between two list items it is a separator, not a break, so a list is
 * still a list. See `src/lib/remark-breaks-outside-lists.ts` for why the
 * usual plugin cannot do both.
 *
 * `remark-gfm` adds tables, strikethrough, task lists and autolinks.
 */
export function ChangelogMarkdown({ body }: { body: string }) {
  return (
    <div className="text-sm changelog-markdown">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkBreaksOutsideLists]}
        components={{
          a: ({ node, ...props }) => (
            <a {...props} target="_blank" rel="noreferrer noopener" />
          ),
        }}
      >
        {body}
      </ReactMarkdown>
    </div>
  )
}
