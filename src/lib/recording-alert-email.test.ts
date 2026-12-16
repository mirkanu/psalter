// #122 — the alert the congregation gets when a recording goes.
//
// The rules:
//   - the email is built by a pure function, so nothing in the values can
//     break the subject or inject markup into the body;
//   - it names the recording and the page where it was found;
//   - sending never throws.
import { describe, it, expect } from 'vitest'
import {
  buildRecordingAlertEmail,
  buildRecordingAlertSubject,
  getRecordingAlertToAddress,
} from './recording-alert-email'

describe('buildRecordingAlertSubject', () => {
  it('names the tune', () => {
    expect(buildRecordingAlertSubject({ tune: 'Wallace', url: 'u', page: null })).toBe(
      'Recording unavailable: Wallace',
    )
  })

  it('falls back when the tune is unknown', () => {
    expect(buildRecordingAlertSubject({ tune: null, url: 'u', page: null })).toBe(
      'Recording unavailable',
    )
  })

  it('flattens a header break out of the tune name', () => {
    const subject = buildRecordingAlertSubject({ tune: 'Wallace\r\nBcc: x', url: 'u', page: null })
    expect(subject).not.toContain('\r')
    expect(subject).not.toContain('\n')
  })
})

describe('buildRecordingAlertEmail', () => {
  it('names the recording and the page', () => {
    const payload = buildRecordingAlertEmail({
      tune: 'Wallace',
      url: 'https://soundcloud.com/connorq/psalm-4-tune-wallace',
      page: '/psalms/4',
    })
    expect(payload.to).toBe(getRecordingAlertToAddress())
    expect(payload.subject).toContain('Wallace')
    expect(payload.text).toContain('psalm-4-tune-wallace')
    expect(payload.text).toContain('/psalms/4')
    expect(payload.html).toContain('psalm-4-tune-wallace')
    expect(payload.html).toContain('/psalms/4')
  })

  it('escapes markup in the values', () => {
    const payload = buildRecordingAlertEmail({
      tune: '<script>alert(1)</script>',
      url: 'https://soundcloud.com/x"><img src=y>',
      page: null,
    })
    expect(payload.html).not.toContain('<script>')
    expect(payload.html).not.toContain('<img')
    expect(payload.text).toContain('<script>') // the plain text is plain
  })

  it('says plainly when the tune or page is unknown', () => {
    const payload = buildRecordingAlertEmail({
      tune: null,
      url: 'https://soundcloud.com/x',
      page: null,
    })
    expect(payload.text).toContain('(tune not known)')
    expect(payload.text).toContain('(page not known)')
  })
})
