// @vitest-environment jsdom
import { describe, it, expect, afterEach } from 'vitest'
import { render, screen, cleanup } from '@testing-library/react'

import AdminOnlyPage from './page'

afterEach(() => {
  cleanup()
})

describe('the admin area index', () => {
  it('links the feedback page and the tune fit reports page', () => {
    render(<AdminOnlyPage />)
    expect(screen.getByRole('link', { name: /feedback submissions/i }).getAttribute('href')).toBe(
      '/admin-only/feedback',
    )
    expect(screen.getByRole('link', { name: /tune fit reports/i }).getAttribute('href')).toBe(
      '/admin-only/tune-fit-feedback',
    )
    expect(
      screen.getByRole('link', { name: /tunes nothing references/i }).getAttribute('href'),
    ).toBe('/admin-only/unreferenced-tunes')
  })
})
