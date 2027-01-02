'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

/**
 * "Send it again" — the reader asks for another confirmation email.
 *
 * The endpoint answers the same way whether or not the address has an
 * account, so the form cannot be used to find out who is registered. The
 * button says "sent" either way.
 */
export function ResendVerificationForm({
  initialEmail = '',
}: {
  initialEmail?: string
}) {
  const [email, setEmail] = useState(initialEmail)
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle')

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    setState('sending')
    try {
      const res = await fetch('/api/reader/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      })
      setState(res.ok ? 'sent' : 'failed')
    } catch {
      setState('failed')
    }
  }

  if (state === 'sent') {
    return (
      <p className="text-sm text-muted-foreground">
        If that address has an account, a new link is on its way.
      </p>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 text-left">
      <div className="space-y-2">
        <Label htmlFor="resendEmail">Email address</Label>
        <Input
          id="resendEmail"
          name="email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
      </div>
      <Button type="submit" disabled={state === 'sending'}>
        {state === 'sending' ? <Loader2 className="size-4 animate-spin" /> : 'Send another link'}
      </Button>
      {state === 'failed' && (
        <p className="text-destructive text-sm">
          The link could not be sent. Please try again.
        </p>
      )}
    </form>
  )
}
