'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from '@/components/ui/select'
import { authClient } from '@/lib/auth-client'
import { todayChangelogDateValue } from '@/lib/changelog-date'
import {
  DEFAULT_CHANGELOG_CATEGORY,
  type ChangelogCategory,
} from '@/lib/changelog-category'

/**
 * Admin-only inline post composer (CHLG-02).
 *
 * This session check decides VISIBILITY ONLY. It is not a security boundary — anyone can
 * call POST /api/changelog directly, which is why that route independently enforces
 * getAdminSessionOr401(). Never treat this component as authorization.
 *
 * `isPending` is branched before `data` because better-auth reports isPending: true on the
 * first client render and throughout SSR; checking `data` first would flash the composer
 * (or flash its absence) for one frame.
 */
export function ChangelogComposer() {
  const router = useRouter()
  const { data: session, isPending } = authClient.useSession()
  const [status, setStatus] = useState<'idle' | 'loading' | 'error'>('idle')
  const [title, setTitle] = useState('')
  const [body, setBody] = useState('')
  // The post's date — a calendar day, which the admin may change. It starts
  // as today, so a post about something that happened today is one field
  // left alone; clearing it dates the post the day it is written.
  const [date, setDate] = useState(() => todayChangelogDateValue())
  // Major — the description is shown in full. Minor — it is folded away
  // behind a "Show more". Major is the default, because a folded
  // description might hide something.
  const [category, setCategory] = useState<ChangelogCategory>(DEFAULT_CHANGELOG_CATEGORY)

  if (isPending) return null
  if (!session || session.user?.role !== 'admin') return null

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setStatus('loading')
    try {
      const res = await fetch('/api/changelog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, body, date, category }),
      })
      if (!res.ok) throw new Error('server error')
      setTitle('')
      setBody('')
      setDate(todayChangelogDateValue())
      setCategory(DEFAULT_CHANGELOG_CATEGORY)
      setStatus('idle')
      router.refresh()
    } catch (err) {
      console.error('[ChangelogComposer] publish failed:', err)
      setStatus('error')
    }
  }

  return (
    <Card className="border-l-4 border-l-primary mt-6" data-changelog-composer>
      <CardHeader>
        <CardTitle className="text-lg font-semibold flex items-center gap-2">
          <Badge variant="secondary">Admin</Badge>
          Write a post
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            required
            placeholder="Post title"
            aria-label="Post title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <Textarea
            required
            rows={6}
            placeholder="What changed?"
            aria-label="Post body"
            className="resize-none"
            value={body}
            onChange={(e) => setBody(e.target.value)}
          />
          <p className="text-xs text-muted-foreground">
            Markdown is supported: **bold**, _italic_, [a link](https://example.org),
            - a list, and `code`. Line breaks are kept as written.
          </p>
          <div className="flex flex-col gap-1">
            <label htmlFor="changelog-post-category" className="text-sm text-muted-foreground">
              Post type
            </label>
            <Select
              value={category}
              onValueChange={(v) => { if (v) setCategory(v as ChangelogCategory) }}
            >
              <SelectTrigger
                id="changelog-post-category"
                className="w-full"
                aria-label="Post type"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="major">Major — always shown in full</SelectItem>
                <SelectItem value="minor">Minor — folded away until opened</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="changelog-post-date" className="text-sm text-muted-foreground">
              Post date
            </label>
            <Input
              id="changelog-post-date"
              type="date"
              aria-label="Post date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
            />
          </div>
          {status === 'error' && (
            <p className="text-sm text-destructive">Couldn&apos;t publish — please try again.</p>
          )}
          <div className="flex justify-end">
            <Button type="submit" disabled={status === 'loading'} className="w-full sm:w-auto">
              {status === 'loading' ? 'Publishing…' : 'Publish post'}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}
