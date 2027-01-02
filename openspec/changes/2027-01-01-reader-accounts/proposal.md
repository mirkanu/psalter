# Proposal

## Why

The Psalter's accounts are made for the operator: an account exists only
because an admin created it. That suits a congregation of a dozen precentors
and suits nobody else — a visitor who wants to keep their own plan, mark a
psalm as theirs, or write a note on a tune has nowhere to put any of it.

The operator asked for public accounts (issue #325), and then revised the
scope: anyone may create an account, the operator is told about every one of
them, and the pages that were kept for precentors open to every signed-in
reader.

## What Changes

- **Anyone may create an account.** A public sign-up page asks for a first
  name, a last name, an email address and a password. Both names are
  required — the form will not submit without them, and the endpoint rejects
  a request that is missing either.
- **The new account is a reader's, not a precentor's.** A new account carries
  the role `user`, which is what the site's admin plugin already uses for
  everybody it does not recognise. The `precentor` role is left for the
  accounts the operator made by hand.
- **The operator is told about every account.** As soon as an account is
  created, the operator gets one email naming it: the first name, the last
  name, the email address, and the date. Every account that exists is
  announced; none is silent.
- **The reader is asked to confirm their address.** A verification link goes
  to the reader, and the account records that the address was confirmed.
  Nothing is held back until it is confirmed — the reader may read, sing
  and keep their library straight away — so the operator's email is sent
  when the account is made, not when the address is confirmed.
- **`/precent` opens to every signed-in reader.** The request-for-rights
  path — the "send a request for an account" button on the sign-in page — is
  withdrawn, because there is nothing left to ask for. The sign-in page says
  "Sign in" and offers a way to create an account instead.
- **The reader's own plan opens to every signed-in member.** It was already
  kept against the reader's own account rather than a role; the wording that
  called its reader a "precentor" is corrected.

## Capabilities

### New Capabilities

- `accounts`: public sign-up, the names it collects, the role a new account
  carries, the operator's notification, and what the sign-in page offers.

### Modified Capabilities

- `daily/custom-plan`: the plan belongs to a signed-in reader, whoever they
  are.

## Impact

- `src/app/api/reader/signup/route.ts` — new: the public sign-up endpoint.
- `src/app/api/reader/verify/route.ts` — new: the verification endpoint.
- `src/app/reader/verify/page.tsx` — new: where the verification link lands.
- `src/app/api/reader/resend-verification/route.ts` — new: "send it again".
- `src/app/signup/page.tsx` and `src/components/auth/SignupForm.tsx` — new.
- `src/components/auth/LoginForm.tsx` — the request-for-rights path is
  withdrawn; the sign-in page offers sign-up.
- `src/lib/reader-accounts.ts` — new: the account tables, their on-demand
  DDL, and the reads and writes over them.
- `src/lib/reader-account-email.ts` — new: the operator's notification.
- `src/db/schema.ts` — the new tables.
- `src/lib/auth.ts` — the sign-up route stays closed to Better Auth; the
  site's own endpoint is the one that opens.
