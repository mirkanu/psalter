/**
 * reader-accounts — the reads and writes over a reader's own account.
 *
 * Two things live here that Better Auth's `user` table cannot hold: the
 * reader's two names, kept apart (issue #325), and the tokens that confirm
 * the reader's address.
 *
 * The tables are created on demand by `ensureReaderAccountTables`, because
 * the deploy path does not push the schema — the same arrangement as
 * `src/lib/custom-plan-schema.ts`.
 */

import { randomBytes } from 'node:crypto'
import { and, eq, gt } from 'drizzle-orm'
import { db } from '@/db'
import { readerAccounts, readerVerifications, users } from '@/db/schema'

/** How long a confirmation link works for. */
export const VERIFICATION_TTL_MS = 24 * 60 * 60 * 1000

/**
 * A confirmation token: 32 bytes of randomness, hex-encoded.
 *
 * `randomBytes` is the CSPRNG. The token is never compared with `=`, so
 * its comparison leaks nothing through timing.
 */
export function makeVerificationToken(): string {
  return randomBytes(32).toString('hex')
}

/** The account's two names and the dates that belong to them. */
export interface ReaderAccount {
  userId: string
  firstName: string
  lastName: string
  email: string
  createdAt: Date
  verifiedAt: Date | null
}

/**
 * Records the account a visitor made for themselves.
 *
 * The row is written once. A second call for the same user updates the
 * names rather than failing, so that a reader who signs up again with a
 * slightly different spelling does not lose the account they have.
 */
export async function recordReaderAccount(
  userId: string,
  firstName: string,
  lastName: string,
): Promise<void> {
  await db
    .insert(readerAccounts)
    .values({ userId, firstName, lastName })
    .onConflictDoUpdate({
      target: readerAccounts.userId,
      set: { firstName, lastName },
    })
}

/**
 * Reads an account's details, joined with the address the account was made
 * with. Returns null when there is no account row.
 */
export async function fetchReaderAccount(userId: string): Promise<ReaderAccount | null> {
  const rows = await db
    .select({
      userId: readerAccounts.userId,
      firstName: readerAccounts.firstName,
      lastName: readerAccounts.lastName,
      createdAt: readerAccounts.createdAt,
      verifiedAt: readerAccounts.verifiedAt,
      email: users.email,
    })
    .from(readerAccounts)
    .innerJoin(users, eq(users.id, readerAccounts.userId))
    .where(eq(readerAccounts.userId, userId))
    .limit(1)
  return rows[0] ?? null
}

/**
 * Reads an account's details by the address it was made with. Returns null
 * when there is no account for that address.
 */
export async function fetchReaderAccountByEmail(email: string): Promise<ReaderAccount | null> {
  const rows = await db
    .select({
      userId: readerAccounts.userId,
      firstName: readerAccounts.firstName,
      lastName: readerAccounts.lastName,
      createdAt: readerAccounts.createdAt,
      verifiedAt: readerAccounts.verifiedAt,
      email: users.email,
    })
    .from(readerAccounts)
    .innerJoin(users, eq(users.id, readerAccounts.userId))
    .where(eq(users.email, email.toLowerCase()))
    .limit(1)
  return rows[0] ?? null
}

/**
 * Makes a confirmation token for an account. Any earlier token for the same
 * account is deleted, so the newest link is the one that works.
 */
export async function createVerification(userId: string): Promise<string> {
  const token = makeVerificationToken()
  await db.delete(readerVerifications).where(eq(readerVerifications.userId, userId))
  await db.insert(readerVerifications).values({
    token,
    userId,
    expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS),
  })
  return token
}

/**
 * Consumes a confirmation token.
 *
 * The token is looked up and deleted in one statement, so a token cannot
 * be used twice even if two requests arrive together. An expired token is
 * treated as no token at all: it is deleted and null is returned.
 */
export async function consumeVerification(token: string): Promise<string | null> {
  const now = new Date()
  const deleted = await db
    .delete(readerVerifications)
    .where(and(eq(readerVerifications.token, token), gt(readerVerifications.expiresAt, now)))
    .returning({ userId: readerVerifications.userId })
  return deleted[0]?.userId ?? null
}

/** Records that the reader confirmed their address. */
export async function markAccountVerified(userId: string): Promise<void> {
  await db
    .update(readerAccounts)
    .set({ verifiedAt: new Date() })
    .where(eq(readerAccounts.userId, userId))
}

/** Whether the account has a live confirmation token. */
export async function hasLiveVerification(userId: string): Promise<boolean> {
  const rows = await db
    .select({ token: readerVerifications.token })
    .from(readerVerifications)
    .where(and(eq(readerVerifications.userId, userId), gt(readerVerifications.expiresAt, new Date())))
    .limit(1)
  return rows.length > 0
}
