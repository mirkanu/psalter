'use client'

import { useState } from 'react'
import Link from '@/components/Link'
import { useRouter, useSearchParams } from 'next/navigation'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { authClient } from '@/lib/auth-client'

/**
 * The public sign-up form — issue #325.
 *
 * A first name and a last name are both required. The form checks them
 * before it sends, because a reader who is told a field is missing after
 * the fact has lost what they typed; the endpoint checks them again,
 * because a check in the browser is a convenience and not a rule.
 */
export function SignupForm() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [field, setField] = useState<string | null>(null)
  const [isPending, setIsPending] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setError(null)
    setField(null)

    if (!firstName.trim()) {
      setError('Please give your first name.')
      setField('firstName')
      return
    }
    if (!lastName.trim()) {
      setError('Please give your last name.')
      setField('lastName')
      return
    }
    if (password.length < 8) {
      setError('Your password must be at least 8 characters.')
      setField('password')
      return
    }

    setIsPending(true)
    try {
      const res = await fetch('/api/reader/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          email: email.trim(),
          password,
        }),
      })

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string
          field?: string
        } | null
        setError(body?.error ?? 'The account could not be made. Please try again.')
        setField(body?.field ?? null)
        return
      }

      // The sign-up endpoint signs the reader in and sets the session
      // cookie. The client session is refreshed so the header and the
      // reader's own pages see it.
      await authClient.getSession({ fetchOptions: { cache: 'no-store' } })

      const raw = searchParams.get('callbackUrl') ?? '/precent'
      // Only a relative same-site path — an absolute URL here would be an
      // open redirect.
      const destination = raw.startsWith('/') && !raw.startsWith('//') ? raw : '/precent'
      window.location.assign(destination)
    } catch {
      setError('The account could not be made. Please check your connection and try again.')
    } finally {
      setIsPending(false)
    }
  }

  return (
    <Card className="w-full max-w-sm">
      <CardHeader>
        <CardTitle>Create an account</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="firstName">First name</Label>
              <Input
                id="firstName"
                name="firstName"
                autoComplete="given-name"
                required
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                aria-invalid={field === 'firstName'}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="lastName">Last name</Label>
              <Input
                id="lastName"
                name="lastName"
                autoComplete="family-name"
                required
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                aria-invalid={field === 'lastName'}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={field === 'email'}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              aria-invalid={field === 'password'}
            />
            <p className="text-muted-foreground text-xs">At least 8 characters.</p>
          </div>
          {error && <p className="text-destructive text-sm">{error}</p>}
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? <Loader2 className="size-4 animate-spin" /> : 'Create account'}
          </Button>
          <p className="text-muted-foreground text-xs">
            Already have an account?{' '}
            <Link href="/login" className="underline underline-offset-2 hover:text-foreground transition-colors">
              Sign in
            </Link>
          </p>
        </form>
      </CardContent>
    </Card>
  )
}
