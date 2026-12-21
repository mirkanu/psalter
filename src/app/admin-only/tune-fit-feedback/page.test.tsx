// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'

const { sessionMock, pairsMock, redirectMock } = vi.hoisted(() => ({
  sessionMock: vi.fn(),
  pairsMock: vi.fn(),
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

vi.mock('@/db/queries/tune-fit-feedback', () => ({
  fetchTuneFitFeedbackByPair: pairsMock,
}))

import Page from './page'

const pairWithTwoReports = {
  psalmId: 10,
  tuneId: 100,
  psalmName: 'The Lord is my Shepherd',
  tuneName: 'Ostend',
  count: 2,
  reports: [
    {
      id: 2,
      note: 'It does not sing well',
      source: 'visitor',
      createdAt: new Date('2026-12-20T10:00:00Z'),
      psalmVersionId: null,
    },
    {
      id: 1,
      note: null,
      source: 'precentor',
      createdAt: new Date('2026-12-19T10:00:00Z'),
      psalmVersionId: 55,
    },
  ],
  psalmVersionIds: [55],
  psalmVersionLabels: ['10a'],
  latestAt: new Date('2026-12-20T10:00:00Z'),
}

beforeEach(() => {
  sessionMock.mockReset()
  pairsMock.mockReset()
  redirectMock.mockReset()
  redirectMock.mockImplementation((url: string) => {
    throw new Error(`redirect:${url}`)
  })
  sessionMock.mockResolvedValue({ user: { role: 'admin' } })
  pairsMock.mockResolvedValue([pairWithTwoReports])
})

afterEach(() => {
  cleanup()
})

describe('the admin page for tune fit reports', () => {
  it('lists a pair once, with the number of reports against it', async () => {
    await render(await Page())
    expect(screen.getAllByText('Ostend')).toHaveLength(1)
    expect(screen.getAllByText('The Lord is my Shepherd')).toHaveLength(1)
    expect(screen.getByText('2')).toBeTruthy()
  })

  it('shows the notes of the reports, newest first', async () => {
    await render(await Page())
    expect(screen.getByText(/It does not sing well/)).toBeTruthy()
  })

  it('says so when there are no reports', async () => {
    pairsMock.mockResolvedValue([])
    await render(await Page())
    expect(screen.getByText(/No tune fit reports yet/)).toBeTruthy()
  })

  it('redirects a visitor without the administrator role to /login', async () => {
    sessionMock.mockResolvedValue({ user: { role: 'precentor' } })
    await expect(Page()).rejects.toThrow('redirect:/login')
  })

  it('redirects a visitor with no session at all to /login', async () => {
    sessionMock.mockResolvedValue(null)
    await expect(Page()).rejects.toThrow('redirect:/login')
  })
})
