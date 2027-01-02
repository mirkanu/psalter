import { describe, it, expect } from 'vitest'
import {
  buildReaderAccountEmail,
  getReaderAccountToAddress,
  DEFAULT_READER_ACCOUNT_TO_ADDRESS,
} from './reader-account-email'

describe('buildReaderAccountEmail', () => {
  const input = {
    firstName: 'Jane',
    lastName: 'McKay',
    email: 'jane@example.com',
    createdAt: new Date('2027-01-01T12:00:00.000Z'),
  }

  it('names the account by its first name, last name and address', () => {
    const payload = buildReaderAccountEmail(input)
    expect(payload.text).toContain('Jane')
    expect(payload.text).toContain('McKay')
    expect(payload.text).toContain('jane@example.com')
    expect(payload.html).toContain('Jane')
    expect(payload.html).toContain('McKay')
    expect(payload.html).toContain('jane@example.com')
  })

  it('carries the date the account was made', () => {
    const payload = buildReaderAccountEmail(input)
    expect(payload.text).toContain('2027-01-01')
  })

  it('writes to the operator', () => {
    const payload = buildReaderAccountEmail(input)
    expect(payload.to).toBe(getReaderAccountToAddress())
  })

  it('defaults the operator to the site owner', () => {
    expect(getReaderAccountToAddress()).toBe(DEFAULT_READER_ACCOUNT_TO_ADDRESS)
  })

  it('sets the reply-to to the new account, so the operator can answer it', () => {
    const payload = buildReaderAccountEmail(input)
    expect(payload.replyTo).toBe('jane@example.com')
  })

  it('does not let a hostile name break out of the html', () => {
    const payload = buildReaderAccountEmail({
      ...input,
      firstName: '<script>alert(1)</script>',
    })
    expect(payload.html).not.toContain('<script>')
    expect(payload.html).toContain('&lt;script&gt;')
  })

  it('does not let a hostile name break out of the subject', () => {
    const payload = buildReaderAccountEmail({
      ...input,
      lastName: 'McKay\r\nBcc: someone@example.com',
    })
    expect(payload.subject).not.toContain('\n')
    expect(payload.subject).not.toContain('\r')
  })

  it('keeps the subject within its length', () => {
    const payload = buildReaderAccountEmail({
      ...input,
      firstName: 'a'.repeat(200),
    })
    expect(payload.subject.length).toBeLessThanOrEqual(120)
  })

  it('does not set a reply-to when the address carries a line break', () => {
    const payload = buildReaderAccountEmail({
      ...input,
      email: 'jane@example.com\r\nBcc: someone@example.com',
    })
    expect(payload.replyTo).toBeUndefined()
  })
})
