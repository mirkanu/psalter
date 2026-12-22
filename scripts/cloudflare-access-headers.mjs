// The headers that let a browser-shaped client past Cloudflare's check.
//
// The `cprc.co.uk` zone runs `security_level = medium` with `browser_check`
// on, so anything that does not look like a browser — a headless Chromium, a
// curl with a spoofed user agent — is met with an interstitial. A real
// visitor never sees it; a probe, every time.
//
// A Cloudflare **Access service token** (`PSALTER_CF_ACCESS_CLIENT_ID` and
// `PSALTER_CF_ACCESS_CLIENT_SECRET` in the psalter vault) is the way past:
// presented as `CF-Access-Client-Id` and `CF-Access-Client-Secret`, the
// request is allowed through the check.
//
// The token is a credential: it is read from the environment and never
// printed. Run the probes under `secret run --` so it is there:
//
//     secret run -- node scripts/probe-daily-plan.mjs https://psalter.cprc.co.uk
//
// Without it the probes still run — they just meet the interstitial, and the
// page's own requests (the verse labels, the build id) come back 403.

/**
 * The Cloudflare Access headers, if the environment carries the token.
 *
 * Returns an empty object when there is no token, so a caller can pass it
 * straight to `setExtraHTTPHeaders`.
 */
export function cloudflareAccessHeaders(env = process.env) {
  const id = env.PSALTER_CF_ACCESS_CLIENT_ID
  const secret = env.PSALTER_CF_ACCESS_CLIENT_SECRET
  if (!id || !secret) return {}
  return {
    'CF-Access-Client-Id': id,
    'CF-Access-Client-Secret': secret,
  }
}
