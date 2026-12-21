// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'

const { sessionMock, tunesMock, redirectMock } = vi.hoisted(() => ({
  sessionMock: vi.fn(),
  tunesMock: vi.fn(),
  redirectMock: vi.fn(),
}))

vi.mock('@/lib/auth', () => ({
  auth: { api: { getSession: sessionMock } },
}))

vi.mock('next/headers', () => ({
  headers: async () => ({}),
}))

vi.mock('next/navigation', () => ({
  redirect: redirectMock,
  notFound: vi.fn(),
}))

vi.mock('@/db/queries/tune-usage', () => ({
  fetchUnreferencedTunes: tunesMock,
}))

import Page from './page'

const unreferenced = {
  id: 42,
  name: 'Nobody Sings This',
  serviceCount: 0,
  setCount: 0,
  psalmLinkCount: 0,
  recommendedPsalmCount: 0,
  backupPsalmCount: 0,
  historicalPsalmCount: 0,
}

beforeEach(() => {
  sessionMock.mockReset()
  tunesMock.mockReset()
  redirectMock.mockReset()
  redirectMock.mockImplementation((url: string) => {
    throw new Error(`redirect:${url}`)
  })
  sessionMock.mockResolvedValue({ user: { role: 'admin' } })
  tunesMock.mockResolvedValue([unreferenced])
})

afterEach(() => {
  cleanup()
})

describe('the report of the tunes nothing references', () => {
  it('lists a tune nothing references, with the counts that say so', async () => {
    await render(await Page())
    expect(screen.getByText('Nobody Sings This')).toBeTruthy()
    // No psalm link, no service, no set.
    expect(screen.getAllByText('0')).toHaveLength(3)
  })

  it('says so when every tune is referenced by something', async () => {
    tunesMock.mockResolvedValue([])
    await render(await Page())
    expect(screen.getByText(/every tune is referenced/i)).toBeTruthy()
  })

  it('redirects a visitor without the administrator role to /login', async () => {
    sessionMock.mockResolvedValue({ user: { role: 'precentor' } })
    await expect(Page()).rejects.toThrow('redirect:/login')
  })

  it('offers no way to change a tune', async () => {
    await render(await Page())
    expect(screen.queryByRole('button')).toBeNull()
    expect(screen.queryByRole('link')).toBeNull()
  })
})
