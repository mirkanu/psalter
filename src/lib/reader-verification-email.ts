/**
 * The reader's own email about their new account — issue #325.
 *
 * Two emails go out when an account is made: one to the operator, which
 * says the account exists (`./reader-account-email`), and one to the
 * reader, which offers them the chance to confirm their address.
 *
 * The confirmation is a courtesy, not a gate — the reader is signed in and
 * may use the site without it. What it buys is that the site can reach
 * them later, and that the operator can see which addresses are real.
 *
 * The reader's email is built by a pure function and sent fire-and-forget,
 * exactly like the operator's.
 */
import { sendEmail, type SendEmailResult } from './email'
import { escapeHtml } from './feedback-email'

export type ReaderVerificationEmailInput = {
  firstName: string
  lastName: string
  email: string
  verificationUrl: string
}

export type ReaderVerificationEmailPayload = {
  to: string
  subject: string
  html: string
  text: string
}

/** Flattens CR/LF/tab runs to a single space and trims. */
function sanitize(value: string): string {
  return value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/**
 * The site's own address for the reader's mail. The link in the email
 * points at the site the reader signed up on, so it is built from the
 * request's host rather than from a fixed origin.
 */
export function getSiteUrl(request: Request): string {
  const url = new URL(request.url)
  // The tunnel in front of the server rewrites the Host header to the
  // server's own address, so the origin of the request URL is not
  // necessarily the one the reader used.
  const host = request.headers.get('x-forwarded-host') ?? request.headers.get('host')
  if (!host) return url.origin
  const proto = request.headers.get('x-forwarded-proto') ?? url.protocol.replace(':', '')
  return `${proto}://${host}`
}

export function buildReaderVerificationEmail(
  input: ReaderVerificationEmailInput,
): ReaderVerificationEmailPayload {
  const { firstName, lastName, email, verificationUrl } = input
  const safeFirst = sanitize(firstName)
  const safeLast = sanitize(lastName)
  const safeEmail = sanitize(email)

  const subject = 'Confirm your CPRC Psalter account'

  const text = [
    `Hi ${safeFirst},`,
    '',
    'Thank you for making an account on the CPRC Psalter.',
    '',
    'Your account is ready to use now — there is nothing you have to do. But if you',
    'confirm your email address, we can write to you if you ever forget your',
    'password.',
    '',
    'To confirm your address, open this link:',
    verificationUrl,
    '',
    'If you did not make this account, you can ignore this email.',
  ].join('\n')

  const html = [
    `<p>Hi ${escapeHtml(safeFirst)},</p>`,
    '<p>Thank you for making an account on the CPRC Psalter.</p>',
    '<p>Your account is ready to use now — there is nothing you have to do. But if you confirm your email address, we can write to you if you ever forget your password.</p>',
    `<p><a href="${escapeHtml(verificationUrl)}">Confirm your email address</a></p>`,
    '<p>If you did not make this account, you can ignore this email.</p>',
  ].join('\n')

  return { to: safeEmail, subject, html, text }
}

/**
 * Fire-and-forget wrapper: builds the confirmation email and sends it.
 * Never throws — a mail outage must never break the sign-up.
 */
export async function sendReaderVerificationEmail(
  input: ReaderVerificationEmailInput,
): Promise<SendEmailResult> {
  try {
    const payload = buildReaderVerificationEmail(input)
    const result = await sendEmail(payload)
    if (!result.ok) {
      console.error('[reader-account] verification email failed:', result.error)
    }
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error'
    console.error('[reader-account] verification email failed:', message)
    return { ok: false, error: message }
  }
}
