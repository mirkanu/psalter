'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { authClient } from '@/lib/auth-client'
import { changelogDateInputValue, formatChangelogDate } from '@/lib/changelog-date'
import { firstBodyParagraph, isSingleParagraphBody } from '@/lib/changelog-body'
import {
  DEFAULT_CHANGELOG_CATEGORY,
  parseChangelogCategory,
  type ChangelogCategory,
} from '@/lib/changelog-category'
import { ChangelogMarkdown } from '@/components/changelog/ChangelogMarkdown'
import type { ChangelogPost } from '@/db/queries/changelog'

interface ChangelogPostCardProps {
  post: ChangelogPost
}

/**
 * The Edit button's visibility is a UI affordance only — PATCH /api/changelog/[id]
 * independently enforces getAdminSessionOr401(). Never treat this as authorization.
 */
export function ChangelogPostCard({ post }: ChangelogPostCardProps) {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  const isAdmin = !isPending && !!session && session.user?.role === 'admin'

  const [isEditing, setIsEditing] = useState(false)
  const [title, setTitle] = useState(post.title)
  const [body, setBody] = useState(post.body)
  // The post's date — a calendar day, in UTC, so it reads the same for
  // every visitor.
  const [date, setDate] = useState(() => changelogDateInputValue(post.createdAt))
  // Major — the description is shown in full. Minor — it is folded away.
  const [category, setCategory] = useState<ChangelogCategory>(() =>
    parseChangelogCategory(post.category) ?? DEFAULT_CHANGELOG_CATEGORY,
  )
  const [expanded, setExpanded] = useState(false)
  // Whether the body is being written or read. The preview renders the
  // Markdown exactly as a visitor would see it.
  const [preview, setPreview] = useState(false)
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')

  // The read view folds on the post's SAVED mark — not on the one being
  // chosen in the edit form — so choosing "Minor" does not fold the post
  // before it is saved.
  const savedCategory = parseChangelogCategory(post.category) ?? DEFAULT_CHANGELOG_CATEGORY
  const isMinor = savedCategory === 'minor'
  // A Minor post with one paragraph has nothing to fold.
  const foldable = isMinor && !isSingleParagraphBody(post.body)

  function startEdit() {
    setTitle(post.title)
    setBody(post.body)
    setDate(changelogDateInputValue(post.createdAt))
    setCategory(parseChangelogCategory(post.category) ?? DEFAULT_CHANGELOG_CATEGORY)
    setExpanded(false)
    setPreview(false)
    setStatus('idle')
    setIsEditing(true)
  }

  function cancelEdit() {
    setTitle(post.title)
    setBody(post.body)
    setDate(changelogDateInputValue(post.createdAt))
    setCategory(parseChangelogCategory(post.category) ?? DEFAULT_CHANGELOG_CATEGORY)
    setExpanded(false)
    setPreview(false)
    setStatus('idle')
    setIsEditing(false)
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault()
    setStatus('loading')
    try {
      const res = await fetch(`/api/changelog/${post.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body, date, category }),
      })
      if (!res.ok) throw new Error('server error')
      setStatus('idle')
      setIsEditing(false)
      router.refresh()
    } catch (err) {
      console.error('[ChangelogPostCard] save failed:', err)
      setStatus('error')
    }
  }

  if (isEditing) {
    return (
      <Card className="border-l-4 border-l-primary" data-changelog-post data-changelog-post-editing>
        <CardHeader>
          <CardTitle className="text-lg font-semibold flex items-center gap-2">
            <Badge variant="secondary">Admin</Badge>
            Edit post
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSave} className="space-y-4">
            <Input
              required
              placeholder="Post title"
              aria-label="Post title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm text-muted-foreground">Post body</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="px-2 text-primary hover:bg-transparent hover:underline"
                  aria-pressed={preview}
                  data-changelog-preview-toggle
                  onClick={() => setPreview((v) => !v)}
                >
                  {preview ? 'Write' : 'Preview'}
                </Button>
              </div>
              {preview ? (
                <div
                  className="rounded-lg border border-input p-3 min-h-24"
                  data-changelog-preview
                >
                  {body.trim() ? (
                    <ChangelogMarkdown body={body} />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Nothing to preview yet — write something first.
                    </p>
                  )}
                </div>
              ) : (
                <Textarea
                  required
                  rows={6}
                  placeholder="What changed?"
                  aria-label="Post body"
                  className="resize-none"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                />
              )}
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`changelog-post-date-${post.id}`} className="text-sm text-muted-foreground">
                Post date
              </label>
              <Input
                id={`changelog-post-date-${post.id}`}
                type="date"
                aria-label="Post date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
              />
            </div>
            <div className="flex flex-col gap-1">
              <label htmlFor={`changelog-post-category-${post.id}`} className="text-sm text-muted-foreground">
                Post type
              </label>
              <select
                id={`changelog-post-category-${post.id}`}
                aria-label="Post type"
                value={category}
                onChange={(e) => setCategory(e.target.value as ChangelogCategory)}
                className="h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2.5 py-1 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30"
              >
                <option value="major">Major — always shown in full</option>
                <option value="minor">Minor — folded away until opened</option>
              </select>
            </div>
            {status === 'error' && (
              <p className="text-sm text-destructive">Couldn&apos;t save — please try again.</p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={cancelEdit} disabled={status === 'loading'}>
                Cancel
              </Button>
              <Button type="submit" disabled={status === 'loading'}>
                {status === 'loading' ? 'Saving…' : 'Save changes'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card data-changelog-post>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle className="text-lg font-semibold">{post.title}</CardTitle>
          <time
            className="text-sm text-muted-foreground"
            dateTime={post.createdAt.toISOString()}
          >
            {formatChangelogDate(post.createdAt)}
          </time>
        </div>
        {isAdmin && (
          <Button type="button" variant="outline" size="sm" onClick={startEdit} data-changelog-post-edit-button>
            Edit
          </Button>
        )}
      </CardHeader>
      <CardContent>
        {foldable && !expanded ? (
          <>
            {/* The teaser is the first paragraph, rendered as Markdown and
                clamped by CSS — so the Markdown is never cut mid-syntax. */}
            <div className="line-clamp-2">
              <ChangelogMarkdown body={firstBodyParagraph(post.body)} />
            </div>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="mt-1 px-0 text-primary hover:bg-transparent hover:underline"
              onClick={() => setExpanded(true)}
              data-changelog-show-more
            >
              Show more
            </Button>
          </>
        ) : (
          <>
            <ChangelogMarkdown body={post.body} />
            {foldable && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="mt-1 px-0 text-primary hover:bg-transparent hover:underline"
                onClick={() => setExpanded(false)}
                data-changelog-show-less
              >
                Show less
              </Button>
            )}
          </>
        )}
      </CardContent>
    </Card>
  )
}
