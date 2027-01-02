import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { admin } from 'better-auth/plugins'
import { db } from '@/db'
import * as schema from '@/db/schema'
import { sendEmail } from '@/lib/email'

const AUTH_URL = process.env.BETTER_AUTH_URL ?? 'http://localhost:3005'

/**
 * The hostname the psalter is moving from. The canonical host is
 * `https://psalter.cprc.co.uk` (see `AUTH_URL`).
 *
 * Kept as a trusted origin for as long as the legacy host still serves the
 * application: a sign-in started on the legacy host posts back to the legacy
 * origin, and Better Auth refuses a request whose origin is not in
 * `trustedOrigins`.
 */
const LEGACY_SITE_URL = 'https://psalter.gsdlabs.dev'

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: schema.users,
      session: schema.sessions,
      account: schema.accounts,
      verification: schema.verifications,
    },
  }),
  emailAndPassword: {
    enabled: true,
    // Issue #325: Better Auth's own sign-up route stays closed. That route
    // takes ONE `name` for the whole account, and the public sign-up asks for
    // a first name and a last name separately — so the site's own endpoint
    // (`/api/reader/signup`) creates the account and reads the two names
    // apart. Closing this route keeps that endpoint the only way a visitor
    // can make an account.
    disableSignUp: true,
    sendResetPassword: async ({ user, url }) => {
      const result = await sendEmail({
        to: user.email,
        subject: 'Reset your CPRC Psalter password',
        text: [
          `Hi ${user.name ?? 'reader'},`,
          '',
          `Someone (hopefully you) requested a password reset for the CPRC Psalter account on ${user.email}.`,
          '',
          'Click the link below to choose a new password. It expires in 1 hour.',
          '',
          url,
          '',
          'If you did not request this, you can safely ignore this email.',
        ].join('\n'),
        html: `
          <p>Hi ${user.name ?? 'reader'},</p>
          <p>Someone (hopefully you) requested a password reset for the CPRC Psalter account on <strong>${user.email}</strong>.</p>
          <p>Click the link below to choose a new password. It expires in 1 hour.</p>
          <p><a href="${url}">${url}</a></p>
          <p>If you did not request this, you can safely ignore this email.</p>
        `,
      })
      // sendEmail contract: never throws. Log the result for production visibility.
      if (!result.ok) {
        console.error('[auth] password-reset email failed:', result.error)
      }
    },
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30, // D-06: 30 days
    updateAge: 60 * 60 * 24,       // refresh expiry daily on use
  },
  plugins: [admin()],
  secret: process.env.BETTER_AUTH_SECRET!,
  baseURL: AUTH_URL,
  // The canonical production domain, plus the domain it is moving from.
  //
  // Phase 18 removed the pre-Phase-18 wildcard 'https://*.vercel.app': it
  // existed for Vercel preview testing, and post-cutover there is no Vercel
  // app to attack.
  //
  // `AUTH_URL` is the canonical domain (`https://psalter.cprc.co.uk` in
  // production). The legacy host is listed as well because it still serves
  // the application until the redirect is in place, and a sign-in started
  // there posts back to the legacy origin — without it in this list, that
  // request is refused as an untrusted origin. It is removed when the
  // legacy host is retired (the domain-retirement task in the
  // `psalter-canonical-domain` change).
  trustedOrigins: [
    AUTH_URL,
    LEGACY_SITE_URL,
  ],
})
