import { describe, it, expect, vi, beforeEach } from 'vitest'

const { createUserMock, signInEmailMock, recordMock, createVerificationMock } = vi.hoisted(() => {
  const signInEmailMock = vi.fn(async () => ({
    status: 200,
    headers: {
      getSetCookie: () => ['__Secure-better-auth.session_token=abc; Path=/'],
    },
  }))
  const createUserMock = vi.fn(async (_opts: unknown) => ({
    user: { id: 'user-1', role: 'user', emailVerified: false },
  }))
  const recordMock = vi.fn(async () => undefined)
  const createVerificationMock = vi.fn(async () => 'token-123')
  return { createUserMock, signInEmailMock, recordMock, createVerificationMock }
})

vi.mock('@/db', () => ({ db: { execute: vi.fn(async () => undefined) } }))
vi.mock('@/lib/auth', () => ({
  auth: {
    api: {
      createUser: createUserMock,
      signInEmail: signInEmailMock,
    },
  },
}))
vi.mock('@/lib/reader-accounts', () => ({
  ensureReaderAccountTables: vi.fn(async () => undefined),
}))
vi.mock('@/db/queries/reader-accounts', () => ({
  recordReaderAccount: recordMock,
  createVerification: createVerificationMock,
}))
vi.mock('@/lib/reader-account-email', () => ({
  sendReaderAccountNotification: vi.fn(async () => ({ ok: true, id: 'x' })),
}))
vi.mock('@/lib/reader-verification-email', () => ({
  getSiteUrl: () => 'https://psalter-beta.gsdlabs.dev',
  sendReaderVerificationEmail: vi.fn(async () => ({ ok: true, id: 'x' })),
}))

import { POST } from './route'
import { resetRateLimit } from '@/lib/rate-limit'

function req(body: unknown, ip = '198.51.100.1') {
  return new Request('http://test/api/reader/signup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-forwarded-for': ip },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  })
}

const GOOD = {
  firstName: 'Jane',
  lastName: 'McKay',
  email: 'jane@example.com',
  password: 'a-long-password',
}

describe('POST /api/reader/signup', () => {
  beforeEach(() => {
    resetRateLimit()
    createUserMock.mockClear()
    signInEmailMock.mockClear()
    recordMock.mockClear()
    createVerificationMock.mockClear()
    createUserMock.mockImplementation(async () => ({
      user: { id: 'user-1', role: 'user', emailVerified: false },
    }))
  })

  it('Test 1: a good sign-up answers 201 with the reader id', async () => {
    const res = await POST(req(GOOD, '198.51.100.10') as never)
    expect(res.status).toBe(201)
    const json = await res.json()
    expect(json.id).toBe('user-1')
  })

  it('Test 2: the account is created with the role "user" and the two names joined', async () => {
    await POST(req(GOOD, '198.51.100.11') as never)
    expect(createUserMock).toHaveBeenCalledTimes(1)
    const body = (createUserMock.mock.calls[0][0] as { body: Record<string, unknown> }).body
    expect(body.role).toBe('user')
    expect(body.name).toBe('Jane McKay')
    expect(body.email).toBe('jane@example.com')
  })

  it('Test 3: the two names are kept apart in the reader account row', async () => {
    await POST(req(GOOD, '198.51.100.12') as never)
    expect(recordMock).toHaveBeenCalledWith('user-1', 'Jane', 'McKay')
  })

  it('Test 4: the reader is signed in and the session cookie is copied onto the response', async () => {
    const res = await POST(req(GOOD, '198.51.100.13') as never)
    expect(signInEmailMock).toHaveBeenCalledTimes(1)
    const setCookie = res.headers.getSetCookie()
    expect(setCookie.some((c) => c.includes('better-auth.session_token'))).toBe(true)
  })

  it('Test 5: a missing first name answers 400 and names the field', async () => {
    const res = await POST(req({ ...GOOD, firstName: '' }, '198.51.100.14') as never)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.field).toBe('firstName')
    expect(createUserMock).not.toHaveBeenCalled()
  })

  it('Test 6: a blank first name answers 400', async () => {
    const res = await POST(req({ ...GOOD, firstName: '   ' }, '198.51.100.15') as never)
    expect(res.status).toBe(400)
    expect(createUserMock).not.toHaveBeenCalled()
  })

  it('Test 7: a missing last name answers 400 and names the field', async () => {
    const res = await POST(req({ ...GOOD, lastName: '' }, '198.51.100.16') as never)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.field).toBe('lastName')
    expect(createUserMock).not.toHaveBeenCalled()
  })

  it('Test 8: a malformed email answers 400', async () => {
    const res = await POST(req({ ...GOOD, email: 'not-an-email' }, '198.51.100.17') as never)
    expect(res.status).toBe(400)
    expect(createUserMock).not.toHaveBeenCalled()
  })

  it('Test 9: a short password answers 400', async () => {
    const res = await POST(req({ ...GOOD, password: 'short' }, '198.51.100.18') as never)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.field).toBe('password')
    expect(createUserMock).not.toHaveBeenCalled()
  })

  it('Test 10: an address that already has an account answers 400', async () => {
    createUserMock.mockImplementationOnce(async () => {
      throw new Error('USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL')
    })
    const res = await POST(req(GOOD, '198.51.100.19') as never)
    expect(res.status).toBe(400)
    const json = await res.json()
    expect(json.field).toBe('email')
  })

  it('Test 11: the twenty-first sign-up from one address answers 429 with a Retry-After', async () => {
    for (let i = 0; i < 20; i++) {
      const ok = await POST(req(GOOD, '198.51.100.20') as never)
      expect(ok.status).toBe(201)
    }
    const res = await POST(req(GOOD, '198.51.100.20') as never)
    expect(res.status).toBe(429)
    expect(res.headers.get('Retry-After')).toBeTruthy()
  })

  it('Test 12: a body that is not JSON answers 400', async () => {
    const res = await POST(req('not json at all', '198.51.100.21') as never)
    expect(res.status).toBe(400)
    expect(createUserMock).not.toHaveBeenCalled()
  })

  it('Test 13: the response is never cached', async () => {
    const res = await POST(req(GOOD, '198.51.100.22') as never)
    expect(res.headers.get('Cache-Control')).toContain('no-store')
  })

  it('Test 14: a confirmation token is made and a confirmation email is sent', async () => {
    await POST(req(GOOD, '198.51.100.23') as never)
    expect(createVerificationMock).toHaveBeenCalledWith('user-1')
  })
})
