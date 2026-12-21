import { describe, it, expect, afterEach } from 'vitest'
import { buildTuneFitFeedbackEmail } from './tune-fit-feedback-email'
import { DEFAULT_FEEDBACK_TO_ADDRESS, getFeedbackToAddress } from './feedback-email'

const ORIGINAL = process.env.PSALTER_FEEDBACK_TO_ADDRESS

afterEach(() => {
  if (ORIGINAL === undefined) delete process.env.PSALTER_FEEDBACK_TO_ADDRESS
  else process.env.PSALTER_FEEDBACK_TO_ADDRESS = ORIGINAL
})

describe('buildTuneFitFeedbackEmail', () => {
  it('names the psalm and the tune in the subject and the body', () => {
    const payload = buildTuneFitFeedbackEmail({
      psalmLabel: 'Psalm 10',
      tuneName: 'Ostend',
      note: 'It does not sing well for me',
    })
    expect(payload.subject).toContain('Psalm 10')
    expect(payload.subject).toContain('Ostend')
    expect(payload.text).toContain('Psalm 10')
    expect(payload.text).toContain('Ostend')
    expect(payload.text).toContain('It does not sing well for me')
    expect(payload.html).toContain('Psalm 10')
    expect(payload.html).toContain('Ostend')
    expect(payload.html).toContain('It does not sing well for me')
  })

  it('says plainly that no note was given', () => {
    const payload = buildTuneFitFeedbackEmail({
      psalmLabel: 'Psalm 10',
      tuneName: 'Ostend',
    })
    expect(payload.text).toContain('(no note given)')
    expect(payload.html).toContain('(no note given)')
  })

  it('goes to exactly one address — the feedback address', () => {
    delete process.env.PSALTER_FEEDBACK_TO_ADDRESS
    const payload = buildTuneFitFeedbackEmail({
      psalmLabel: 'Psalm 10',
      tuneName: 'Ostend',
    })
    expect(payload.to).toBe(DEFAULT_FEEDBACK_TO_ADDRESS)
    expect(payload.to).toBe('manuelkuhs@gmail.com')
    expect(Array.isArray(payload.to)).toBe(false)
    // The payload carries no cc or bcc at all — there is nowhere else for it to go.
    expect(Object.keys(payload).sort()).toEqual(['html', 'subject', 'text', 'to'])
  })

  it('honours PSALTER_FEEDBACK_TO_ADDRESS as the single recipient', () => {
    process.env.PSALTER_FEEDBACK_TO_ADDRESS = 'someone-else@example.com'
    const payload = buildTuneFitFeedbackEmail({
      psalmLabel: 'Psalm 10',
      tuneName: 'Ostend',
    })
    expect(payload.to).toBe('someone-else@example.com')
    expect(getFeedbackToAddress()).toBe('someone-else@example.com')
  })

  it('escapes a note that carries markup', () => {
    const payload = buildTuneFitFeedbackEmail({
      psalmLabel: 'Psalm 10',
      tuneName: 'Ostend',
      note: '<script>alert(1)</script>',
    })
    expect(payload.html).not.toContain('<script>')
    expect(payload.html).toContain('&lt;script&gt;')
  })

  it('names the psalm version when one was given', () => {
    const payload = buildTuneFitFeedbackEmail({
      psalmLabel: 'Psalm 10',
      psalmVersionLabel: '10a',
      tuneName: 'Ostend',
    })
    expect(payload.text).toContain('10a')
    expect(payload.html).toContain('10a')
  })
})
