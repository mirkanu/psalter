/**
 * remark-breaks-outside-lists — a single newline is a line break, except
 * inside a list.
 *
 * **Why the usual plugin is not enough.** The body is Markdown, but the
 * bodies written before the site understood Markdown were plain lines, and
 * they are shown with their line breaks. Markdown, though, joins the lines
 * of a paragraph into one — which would change every existing post.
 *
 * The plain plugin that turns a soft break into `<br>` has the opposite
 * fault: it turns the newline *between* two list items into a break, so
 * "- one\n- two" becomes a single item with a line break in it, and the
 * list stops being a list.
 *
 * So the rule here is narrower and is the one a body actually wants: a
 * newline inside an ordinary paragraph is a line break, and a newline
 * between list items is a list.
 *
 * It is written by hand rather than with `unist-util-visit` because the
 * plugin needs to know whether a text node is inside a list item, and
 * walking the tree with that knowledge is a few lines.
 */

interface MdastNode {
  type: string
  value?: string
  children?: MdastNode[]
}

export function remarkBreaksOutsideLists() {
  return (tree: MdastNode) => {
    walk(tree, false)
  }
}

function walk(node: MdastNode, insideList: boolean): void {
  const children = node.children
  if (!children) return

  // A list item's own text is left alone: the newline between two items is
  // a separator, not a line break.
  const inList = insideList || node.type === 'listItem'

  for (let i = 0; i < children.length; i++) {
    const child = children[i]
    if (!inList && child.type === 'text' && child.value?.includes('\n')) {
      const replacement: MdastNode[] = []
      const parts = child.value.split('\n')
      parts.forEach((part, index) => {
        if (index > 0) replacement.push({ type: 'break' })
        if (part) replacement.push({ type: 'text', value: part })
      })
      children.splice(i, 1, ...replacement)
      i += replacement.length - 1
      continue
    }
    walk(child, inList)
  }
}
