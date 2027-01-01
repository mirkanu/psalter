import { describe, it, expect, vi } from 'vitest'

/**
 * The plan's own address.
 *
 * The plan lives in the custom version tab of the daily plan's page, so this
 * address leads there — it is not deleted, because the links already given
 * out (the home page's pill, the sign-in callback, a bookmark) have to keep
 * working.
 */

const { redirectMock } = vi.hoisted(() => ({ redirectMock: vi.fn() }))

vi.mock('next/navigation', () => ({ redirect: redirectMock }))

import CustomPlanPage from './page'

describe('/daily/custom', () => {
  it('leads to the daily plan’s page with the custom version tab', () => {
    redirectMock.mockImplementation(() => {
      throw new Error('NEXT_REDIRECT')
    })
    expect(() => CustomPlanPage()).toThrow('NEXT_REDIRECT')
    expect(redirectMock).toHaveBeenCalledWith('/daily?tab=custom')
  })
})
