// The reader's own plan — issue #322, redesigned in issue #326, and shown in
// the daily plan's page in issue #329.
//
// The plan is not on a page of its own any more: it is in the custom version
// tab of the daily plan's page (`/daily?tab=custom`), which is where the
// reader is taken when they follow the home page's way to it, and where the
// sign-in returns them.
//
// This address keeps working, so that the links already given out — the home
// page's pill, the sign-in callback, a bookmark — lead to the one place the
// plan lives.
//
// It is a route handler and not a page, so that the redirect is a real one.
// A page's redirect is drawn into the page's HTML as a meta-refresh, which
// leaves the reader looking at an empty page for a second first.
export const dynamic = 'force-dynamic'

/** Where the plan lives. */
const PLAN = '/daily?tab=custom'

/**
 * The redirect's target is *relative*, so that the reader is sent to their
 * own host's address. The tunnel in front of the server rewrites the `Host`
 * header to the server's own address, so an absolute URL built from the
 * request would send a reader on the preview to `localhost`.
 */
export function GET() {
  return new Response(null, { status: 307, headers: { Location: PLAN } })
}
