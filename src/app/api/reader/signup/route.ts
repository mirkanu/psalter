// The public sign-up — issue #325.
//
// A visitor makes their own account here. The route is the only way an
// account can be made by a visitor: Better Auth's own sign-up route is
// closed (`disableSignUp: true` in `src/lib/auth.ts`), because that route
// takes one name for the whole account, and the sign-up asks for a first
// name and a last name separately.
//
// The account is created through the admin plugin's server-side
// `createUser`, which sets the role to `user`. The reader is signed in by
// the same request, and the session cookie is copied onto the response.
//
// The operator is told about the account in the same request, with the
// account's details — see `src/lib/reader-account-email.ts`.
//
// The response is never cached: it carries a session cookie, and the
// `cprc.co.uk` zone's cache rules must never serve it to anybody else.

import { NextResponse } from 'next/server'
import { db } from '@/db'
import { auth } from '@/lib/auth'
import { ensureReaderAccountTables } from '@/lib/reader-accounts'
import {
  createVerification,
  recordReaderAccount,
} from '@/db/queries/reader-accounts'
import { sendReaderAccountNotification } from '@/lib/reader-account-email'
import { getSiteUrl, sendReaderVerificationEmail } from '@/lib/reader-verification-email'
import { checkRateLimit, getClientIp } from '@/lib/rate-limit'

export const dynamic = 'force-dynamic'

/**
 * Twenty sign-ups an hour from one address.
 *
 * The key is the client's IP, so a household or a church's wifi shares one
 * budget — five an hour would have turned a family signing up together
 * into a wall. Twenty is still far below what a script does, and the
 * operator's inbox is protected by the global cap below rather than by
 * this one.
 */
const SIGNUP_LIMIT = 20
const SIGNUP_WINDOW_MS = 60 * 60 * 1000

/** The shortest password Better Auth will hash. */
const MIN_PASSWORD_LENGTH = 8

/** The longest password we will accept, so a huge body cannot be hashed. */
const MAX_PASSWORD_LENGTH = 256

/**
 * The global hourly cap on notifications to the operator.
 *
 * A backstop against a flood from many addresses, not the normal path.
 * When it is hit the account is still created and still listed in
 * `/dev/accounts`; the operator loses an email, not an account.
 */
const OPERATOR_NOTIFICATIONS_PER_HOUR = 50

/** How many operator notifications have gone out in this hour. */
let operatorNotificationsThisHour = 0
let operatorNotificationsHourStart = Date.now()

function operatorNotificationAllowed(): boolean {
  const now = Date.now()
  if (now - operatorNotificationsHourStart >= SIGNUP_WINDOW_MS) {
    operatorNotificationsThisHour = 0
    operatorNotificationsHourStart = now
  }
  if (operatorNotificationsThisHour >= OPERATOR_NOTIFICATIONS_PER_HOUR) {
    return false
  }
  operatorNotificationsThisHour += 1
  return true
}

/** A loose check: something, something, something@something.tld. */
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function badRequest(message: string, field?: string): NextResponse {
  return NextResponse.json(
    { error: message, ...(field ? { field } : {}) },
    { status: 400, headers: { 'Cache-Control': 'private, no-store' } },
  )
}

export async function POST(req: Request) {
  const ip = getClientIp(req)
  const limit = checkRateLimit(`reader-signup:${ip}`, {
    limit: SIGNUP_LIMIT,
    windowMs: SIGNUP_WINDOW_MS,
  })
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many sign-ups from this address. Please try again later.' },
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
    return badRequest('The request could not be read.')
  }

  const firstName = typeof body.firstName === 'string' ? body.firstName.trim() : ''
  const lastName = typeof body.lastName === 'string' ? body.lastName.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
  const password = typeof body.password === 'string' ? body.password : ''

  if (!firstName) return badRequest('Please give your first name.', 'firstName')
  if (!lastName) return badRequest('Please give your last name.', 'lastName')
  if (!email) return badRequest('Please give your email address.', 'email')
  if (!EMAIL_RE.test(email)) {
    return badRequest('That does not look like an email address.', 'email')
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return badRequest(
      `Your password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      'password',
    )
  }
  if (password.length > MAX_PASSWORD_LENGTH) {
    return badRequest('That password is too long.', 'password')
  }

  await ensureReaderAccountTables(db)

  // The account itself. The admin plugin's `createUser` sets the role to
  // `user` — the role of an ordinary reader — and refuses a role that is
  // not one of its own, so a caller cannot make themselves an admin here.
  let userId: string
  try {
    const created = await auth.api.createUser({
      body: {
        email,
        password,
        name: `${firstName} ${lastName}`,
        role: 'user',
      },
    })
    userId = created.user.id
  } catch (err) {
    const message = err instanceof Error ? err.message : ''
    if (message.includes('already exists') || message.includes('USER_ALREADY_EXISTS')) {
      return badRequest('That email address is already in use.', 'email')
    }
    console.error('[reader-signup] the account could not be created:', message)
    return NextResponse.json(
      { error: 'The account could not be made. Please try again.' },
      { status: 500, headers: { 'Cache-Control': 'private, no-store' } },
    )
  }

  await recordReaderAccount(userId, firstName, lastName)

  // The reader's own confirmation link. Its being made is not a gate: the
  // reader is signed in below whatever happens with the mail.
  let verificationUrl: string | null = null
  try {
    const token = await createVerification(userId)
    const siteUrl = getSiteUrl(req)
    verificationUrl = `${siteUrl}/reader/verify?token=${encodeURIComponent(token)}`
    await sendReaderVerificationEmail({
      firstName,
      lastName,
      email,
      verificationUrl,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error'
    console.error('[reader-signup] the confirmation email could not be sent:', message)
  }

  // The operator's notification. Fire-and-forget: it never fails the
  // sign-up, and the account is already saved.
  if (operatorNotificationAllowed()) {
    await sendReaderAccountNotification({
      firstName,
      lastName,
      email,
      createdAt: new Date(),
    })
  } else {
    console.warn(
      '[reader-signup] the operator notification cap was reached; the account was still made',
    )
  }

  // Sign the reader in. Better Auth's own sign-in route does this, and the
  // session cookie it sets is copied onto our response.
  const session = await auth.api.signInEmail({
    body: { email, password },
    asResponse: true,
    returnHeaders: true,
  })

  const res = NextResponse.json(
    {
      id: userId,
      name: `${firstName} ${lastName}`,
      email,
      ...(verificationUrl ? { verificationSent: true } : {}),
    },
    { status: 201, headers: { 'Cache-Control': 'private, no-store' } },
  )

  for (const cookie of session.headers.getSetCookie?.() ?? []) {
    res.headers.append('Set-Cookie', cookie)
  }

  return res
}
