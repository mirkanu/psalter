/**
 * The operator's notification about a new account — issue #325.
 *
 * Builds directly on the Phase 07 `sendEmail` primitive (`./email`) — this
 * module never constructs its own Resend client.
 *
 * Every value in `ReaderAccountEmailInput` came from a public sign-up form
 * and is therefore untrusted. `buildReaderAccountEmail` is a pure function:
 * it must never let hostile content inject markup into the html body or
 * break out of the subject header via CR/LF. `sendReaderAccountNotification`
 * must never throw, re-attempt a failed send, or log personal data — a mail
 * outage must never break the sign-up that is already saved.
 */
import { sendEmail, type SendEmailResult } from './email'
import { escapeHtml } from './feedback-email'

export const DEFAULT_READER_ACCOUNT_TO_ADDRESS = 'manuelkuhs@gmail.com'
export const MAX_SUBJECT_LENGTH = 120

export type ReaderAccountEmailInput = {
  firstName: string
  lastName: string
  email: string
  createdAt?: Date
}

export type ReaderAccountEmailPayload = {
  to: string
  subject: string
  html: string
  text: string
  replyTo?: string
}

const CRLF_RE = /[\r\n]/
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/**
 * Whether the address may be used as a reply-to.
 *
 * Sanitising flattens a line break into a space, which leaves a value that
 * is no longer an address at all — so the address is checked against the
 * email shape, not merely against the absence of CR/LF. `sendEmail` refuses
 * a reply-to with a line break in it, but it does not know that
 * `"a@b.com Bcc: x@y.com"` is not an address.
 */
function canBeReplyTo(value: string): boolean {
  return EMAIL_RE.test(value) && !CRLF_RE.test(value)
}

/**
 * Resolves the operator's address. Overridable via env, correct by default.
 *
 * It is the same address the feedback form writes to, so the operator has
 * one inbox for the site's mail.
 */
export function getReaderAccountToAddress(): string {
  return process.env.PSALTER_FEEDBACK_TO_ADDRESS || DEFAULT_READER_ACCOUNT_TO_ADDRESS
}

/**
 * Flattens CR/LF/tab runs to a single space and trims. `sendEmail` rejects
 * (rather than strips) CR/LF in the subject, so an unsanitised hostile name
 * would silently drop the whole notification.
 */
function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
}

function formatDate(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export function buildReaderAccountEmail(
  input: ReaderAccountEmailInput,
): ReaderAccountEmailPayload {
  const { firstName, lastName, email } = input
  const createdAt = input.createdAt ?? new Date()

  const safeFirst = sanitizeHeaderValue(firstName)
  const safeLast = sanitizeHeaderValue(lastName)
  const safeEmail = sanitizeHeaderValue(email)
  const replyTo = canBeReplyTo(email.trim()) ? email.trim() : undefined

  const subject = `New CPRC Psalter account: ${safeFirst} ${safeLast}`.slice(
    0,
    MAX_SUBJECT_LENGTH,
  )

  const text = [
    'A new account was made on psalter.cprc.co.uk',
    '',
    `First name: ${safeFirst}`,
    `Last name: ${safeLast}`,
    `Email: ${safeEmail}`,
    `Created: ${formatDate(createdAt)}`,
    '',
    'The account may read, sing, and keep its own plan, notes and favourites.',
    'You can see it, and every other account, at /dev/accounts.',
  ].join('\n')

  const html = [
    '<p>A new account was made on psalter.cprc.co.uk</p>',
    '<p>' +
      `<strong>First name:</strong> ${escapeHtml(safeFirst)}<br>` +
      `<strong>Last name:</strong> ${escapeHtml(safeLast)}<br>` +
      `<strong>Email:</strong> ${escapeHtml(safeEmail)}<br>` +
      `<strong>Created:</strong> ${escapeHtml(formatDate(createdAt))}` +
      '</p>',
    '<p>The account may read, sing, and keep its own plan, notes and favourites.</p>',
    '<p>You can see it, and every other account, at <code>/dev/accounts</code>.</p>',
  ].join('\n')

  return {
    to: getReaderAccountToAddress(),
    subject,
    html,
    text,
    ...(replyTo ? { replyTo } : {}),
  }
}

/**
 * Fire-and-forget wrapper: builds the notification, sends it through the
 * Phase 07 `sendEmail`, and never throws.
 *
 * Never logs the account's details, only the failure reason. Does not
 * queue or re-attempt a failed send: the account is already saved in
 * Postgres, and the operator can see it in `/dev/accounts` whether or not
 * the mail arrived.
 */
export async function sendReaderAccountNotification(
  input: ReaderAccountEmailInput,
): Promise<SendEmailResult> {
  try {
    const payload = buildReaderAccountEmail(input)
    const result = await sendEmail(payload)
    if (!result.ok) {
      console.error('[reader-account] notification email failed:', result.error)
    }
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error'
    console.error('[reader-account] notification email failed:', message)
    return { ok: false, error: message }
  }
}
