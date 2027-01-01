import { describe, it, expect } from 'vitest'
import { GET } from './route'

/**
 * The plan's own address.
 *
 * The plan lives in the custom version tab of the daily plan's page, so this
 * address leads there — it is not deleted, because the links already given
 * out (the home page's pill, the sign-in callback, a bookmark) have to keep
 * working.
 *
 * The target is relative: the tunnel in front of the server rewrites the
 * `Host` header, so an absolute URL would send a reader to `localhost`.
 */
describe('/daily/custom', () => {
  it('redirects to the daily plan’s page with the custom version tab', () => {
    const res = GET()
    expect(res.status).toBe(307)
    expect(res.headers.get('location')).toBe('/daily?tab=custom')
  })
})
