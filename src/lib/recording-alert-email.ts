/**
 * Recording-alert email — telling the congregation that a recording has gone.
 *
 * Every recording the site plays is somebody else's upload, so a track can
 * be deleted at any time and the visitor is left with a player that says
 * the URL is invalid. This module tells the congregation, once.
 *
 * It follows `feedback-email.ts`: a pure builder (so nothing in the values
 * can break the subject or inject markup into the body) and the shared
 * `sendEmail` primitive, which never throws — a mail outage must never
 * break the check that found the broken recording.
 */

import { sendEmail, type SendEmailResult } from './email'

/** Where the alert goes. The owner address by default; overridable. */
export const DEFAULT_RECORDING_ALERT_TO_ADDRESS = 'manuelkuhs@gmail.com'

export type RecordingAlertInput = {
  /** The tune whose recording cannot play. */
  tune: string | null
  /** The recording's address. */
  url: string
  /** The page where it was found, when the visitor's page is known. */
  page: string | null
  /** Which provider the recording is hosted on. */
  provider?: string | null
  /** When it was found. */
  foundAt?: Date
}

export type RecordingAlertPayload = {
  to: string
  subject: string
  html: string
  text: string
}

/** Resolves the alert address. Overridable via env, correct by default. */
export function getRecordingAlertToAddress(): string {
  return process.env.PSALTER_RECORDING_ALERT_TO || DEFAULT_RECORDING_ALERT_TO_ADDRESS
}

/** Escapes a string for safe interpolation into HTML. */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

/** Flattens CR/LF/tab runs — `sendEmail` rejects them in the subject. */
function sanitizeHeaderValue(value: string): string {
  return value.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim()
}

/** The subject line: the tune, or the address when the tune is unknown. */
export function buildRecordingAlertSubject(input: RecordingAlertInput): string {
  const tune = input.tune ? sanitizeHeaderValue(input.tune) : ''
  return tune ? `Recording unavailable: ${tune}` : 'Recording unavailable'
}

/** Builds the message. Pure — the caller sends it. */
export function buildRecordingAlertEmail(input: RecordingAlertInput): RecordingAlertPayload {
  const tune = input.tune ?? '(tune not known)'
  const url = input.url
  const page = input.page ?? '(page not known)'
  const provider = input.provider ?? 'soundcloud'
  const foundAt = (input.foundAt ?? new Date()).toISOString()

  const subject = buildRecordingAlertSubject(input)
  const html = `<div style="font-family:system-ui,sans-serif;font-size:15px;line-height:1.5">
  <p><strong>A recording the site plays is no longer available.</strong></p>
  <p>A visitor rendered it and the player could not play it, so the site has replaced the player with a notice. This is the first time this recording has been reported.</p>
  <table cellpadding="4" cellspacing="0" style="margin:16px 0;border-collapse:collapse">
    <tr><td style="color:#666">Tune</td><td><strong>${escapeHtml(tune)}</strong></td></tr>
    <tr><td style="color:#666">Provider</td><td>${escapeHtml(provider)}</td></tr>
    <tr><td style="color:#666">Recording</td><td style="word-break:break-all">${escapeHtml(url)}</td></tr>
    <tr><td style="color:#666">Found on</td><td>${escapeHtml(page)}</td></tr>
    <tr><td style="color:#666">Found at</td><td>${escapeHtml(foundAt)}</td></tr>
  </table>
  <p>What to do: every recording the site plays belongs to somebody else's account, so it cannot be restored from here. To find another recording of the same tune, run
  <code style="background:#f4f4f4;padding:2px 4px">npm run find:recordings "&lt;tune&gt;"</code>
  on the development machine, and the replacement is then recorded in
  <code style="background:#f4f4f4;padding:2px 4px">src/lib/recording-health.ts</code> and applied with
  <code style="background:#f4f4f4;padding:2px 4px">npm run repair:recordings</code>.</p>
  <p style="color:#666;font-size:13px">You are emailed once for each recording, when it is first found to be broken.</p>
</div>`

  const text = [
    'A recording the site plays is no longer available.',
    '',
    `Tune: ${tune}`,
    `Provider: ${provider}`,
    `Recording: ${url}`,
    `Found on: ${page}`,
    `Found at: ${foundAt}`,
    '',
    'Every recording the site plays belongs to somebody else\'s account, so it cannot be restored from here.',
    'To find another recording of the same tune:',
    `  npm run find:recordings "${input.tune ?? '<tune>'}"`,
    'and then record the replacement in src/lib/recording-health.ts and run:',
    '  npm run repair:recordings -- --apply',
    '',
    'You are emailed once for each recording, when it is first found to be broken.',
  ].join('\n')

  return { to: getRecordingAlertToAddress(), subject, html, text }
}

/**
 * Build and send the alert. Never throws — a mail outage must not break
 * the check that found the broken recording.
 */
export async function sendRecordingAlert(
  input: RecordingAlertInput,
): Promise<SendEmailResult> {
  try {
    const payload = buildRecordingAlertEmail(input)
    return await sendEmail({
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      text: payload.text,
    })
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error'
    console.error('[recording-alert] send failed:', message)
    return { ok: false, error: message }
  }
}
