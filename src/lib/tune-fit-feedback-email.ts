/**
 * tune-fit-feedback-email — the operator notification for a "this tune does
 * not fit this psalm" report (issue #138).
 *
 * Origin: the `tune-fit-feedback-and-usage` OpenSpec change (design.md D9).
 * It builds on the site's shared mail primitive (`./email`) and never
 * constructs its own Resend client.
 *
 * Two rules matter here:
 *
 * 1. **One recipient.** The report goes to the site's feedback address and
 *    to nobody else — not to the person who reported it, not to a precentor,
 *    not to a list. `to` is a single address, never an array, and there is no
 *    cc or bcc.
 * 2. **The report is not a correspondence.** A reporter may leave a note,
 *    but the note is not an email address and nothing is ever replied to.
 *
 * The note is untrusted text from an anonymous visitor, so it is escaped
 * before it goes anywhere near the HTML body.
 */
import { sendEmail, type SendEmailResult } from './email'
import { escapeHtml, getFeedbackToAddress } from './feedback-email'

export const MAX_SUBJECT_LENGTH = 120

export type TuneFitFeedbackEmailInput = {
  /** The psalm the report is about, e.g. "Psalm 10". */
  psalmLabel: string
  /** The tune the report is about, e.g. "Ostend". */
  tuneName: string
  /** The psalm version named, if any — e.g. "10a". */
  psalmVersionLabel?: string | null
  /** What the reporter wrote, if anything. */
  note?: string | null
  /** Where the report came from: 'visitor' or 'precentor'. */
  source?: string | null
  submittedAt?: Date
}

export type TuneFitFeedbackEmailPayload = {
  /** Exactly one address — never a list. */
  to: string
  subject: string
  html: string
  text: string
}

function formatOrNotGiven(value: string | null | undefined): string {
  return value && value.trim() ? value : '(not given)'
}

/**
 * Builds the notification. A pure function, so the body can be tested
 * without sending anything.
 */
export function buildTuneFitFeedbackEmail(
  input: TuneFitFeedbackEmailInput,
): TuneFitFeedbackEmailPayload {
  const { psalmLabel, tuneName, psalmVersionLabel, note, source } = input
  const submittedAt = input.submittedAt ?? new Date()

  const subject = `Tune report: ${tuneName} does not fit ${psalmLabel}`.slice(0, MAX_SUBJECT_LENGTH)

  const text = [
    'A tune-fit report from psalter.cprc.co.uk',
    '',
    `Psalm: ${psalmLabel}`,
    `Tune: ${tuneName}`,
    `Psalm version: ${formatOrNotGiven(psalmVersionLabel)}`,
    `Source: ${formatOrNotGiven(source)}`,
    `Submitted: ${submittedAt.toISOString()}`,
    '',
    'Note:',
    note && note.trim() ? note : '(no note given)',
  ].join('\n')

  const html = [
    '<p>A tune-fit report from psalter.cprc.co.uk</p>',
    '<p>' +
      `<strong>Psalm:</strong> ${escapeHtml(psalmLabel)}<br>` +
      `<strong>Tune:</strong> ${escapeHtml(tuneName)}<br>` +
      `<strong>Psalm version:</strong> ${escapeHtml(formatOrNotGiven(psalmVersionLabel))}<br>` +
      `<strong>Source:</strong> ${escapeHtml(formatOrNotGiven(source))}<br>` +
      `<strong>Submitted:</strong> ${escapeHtml(submittedAt.toISOString())}` +
      '</p>',
    `<p style="white-space:pre-wrap">${escapeHtml(note && note.trim() ? note : '(no note given)')}</p>`,
  ].join('\n')

  return {
    to: getFeedbackToAddress(),
    subject,
    html,
    text,
  }
}

/**
 * Fire-and-forget wrapper: builds the notification, sends it through the
 * shared primitive, and never throws. A mail outage must never lose a
 * report — the report is already stored in Postgres by the time this runs.
 */
export async function sendTuneFitFeedbackNotification(
  input: TuneFitFeedbackEmailInput,
): Promise<SendEmailResult> {
  try {
    const payload = buildTuneFitFeedbackEmail(input)
    const result = await sendEmail(payload)
    if (!result.ok) {
      console.error('[tune-fit-feedback] notification email failed:', result.error)
    }
    return result
  } catch (err) {
    const message = err instanceof Error ? err.message : 'unknown error'
    console.error('[tune-fit-feedback] notification email failed:', message)
    return { ok: false, error: message }
  }
}
