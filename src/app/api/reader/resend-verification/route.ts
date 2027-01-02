// "Send the confirmation again" — issue #325.
//
// A reader whose confirmation mail did not arrive asks for another. The
// endpoint answers 200 whether or not the address has an account, so it
// cannot be used to find out who is registered.

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { ensureReaderAccountTables } from '@/lib/reader-accounts'
import {
  createVerification,
  fetchReaderAccountByEmail,
} from '@/db/queries/reader-accounts'
import { sendReaderVerificationEmail, getSiteUrl } from '@/lib/reader-verification-email'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/**
 * Twenty requests an hour from one address.
 *
 * The key is the client's IP, so a household or a church's wifi shares one
 * budget — five an hour would have turned a family each asking for their
 * own link into a wall.
 */
const RESEND_LIMIT = 20
const RESEND_WINDOW_MS = 60 * 60 * 1000

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export async function POST(req: Request) {
  const ip = getClientIp(req)
  const limit = checkRateLimit(`reader-resend:${ip}`, {
    limit: RESEND_LIMIT,
    windowMs: RESEND_WINDOW_MS,
  })
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests from this address. Please try again later.' },
      {
        status: 429,
        headers: {
          'Retry-After': String(limit.retryAfterSeconds),
          'Cache-Control': 'private, no-store',
        },
      },
    )
  }

  let body: Record<string, unknown>
  try {
    body = (await req.json()) as Record<string, unknown>
  } catch {
    body = {}
  }

  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''

  await ensureReaderAccountTables(db)

  if (email && EMAIL_RE.test(email)) {
    const account = await fetchReaderAccountByEmail(email)
    if (account) {
      try {
        const token = await createVerification(account.userId)
        const siteUrl = getSiteUrl(req)
        await sendReaderVerificationEmail({
          firstName: account.firstName,
          lastName: account.lastName,
          email: account.email,
          verificationUrl: `${siteUrl}/reader/verify?token=${encodeURIComponent(token)}`,
        })
      } catch (err) {
        const message = err instanceof Error ? err.message : 'unknown error'
        console.error('[reader-resend] the confirmation email could not be sent:', message)
      }
    }
  }

  // The same answer either way, so the endpoint says nothing about which
  // addresses are registered.
  return NextResponse.json(
    { status: true },
    { headers: { 'Cache-Control': 'private, no-store' } },
  )
}
