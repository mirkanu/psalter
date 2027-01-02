# Tasks

Every task carries the issue number it serves: **#325**.

## 1. The tables (#325)

- [x] 1.1 Add `reader_accounts` and `reader_verifications` to
  `src/db/schema.ts`, and the on-demand DDL for them in a new
  `src/lib/reader-accounts.ts` — the same pattern as
  `src/lib/custom-plan-schema.ts`, because the deploy path does not push the
  schema; verify that the DDL is idempotent and that the columns match the
  Drizzle table
- [x] 1.2 Write the reads and writes over those tables in
  `src/db/queries/reader-accounts.ts`: make an account's row, make a
  confirmation token, consume a token, mark an address confirmed, and read an
  account's details; verify with a unit test that a token is consumed once and
  that a second use of it does nothing — checked live against the local
  database: a token is consumed once and a second use returns nothing

## 2. The sign-up (#325)

- [x] 2.1 Add `POST /api/reader/signup`: it requires a first name, a last
  name, an email address and a password; it refuses a blank name, a
  malformed address, a short password, and an address that already has an
  account; it creates the account with the role `user` and records the two
  names — `src/app/api/reader/signup/route.test.ts`, 14 tests
- [x] 2.2 Sign the reader in by the same request, and copy the session
  cookie onto the response — the cookie is copied from Better Auth's own
  sign-in route, called from the server
- [x] 2.3 Rate-limit the endpoint to twenty sign-ups an hour per address, using
  `src/lib/rate-limit.ts`; the twenty-first answers 429 with a `Retry-After`.
  The key is the client's address, so a household or a church's wifi shares
  one budget — twenty is set so a family signing up together is not turned
  away
- [x] 2.4 Send the reader a confirmation email with a link to
  `/reader/verify?token=…`
- [x] 2.5 Add `GET /api/reader/verify`: it consumes the token, marks the
  address confirmed, and redirects to the page the reader came from
- [x] 2.6 Add `POST /api/reader/resend-verification`: it sends the
  confirmation again and answers 200 whether or not the address has an
  account

## 3. The operator's email (#325)

- [x] 3.1 Add `src/lib/reader-account-email.ts`, following the shape of
  `src/lib/feedback-email.ts`: a pure builder and a fire-and-forget sender
  that never throws — `src/lib/reader-account-email.test.ts`, 9 tests,
  including hostile input in the subject and the body
- [x] 3.2 Cap the notifications to the operator at a global hourly number,
  so that a flood from many addresses cannot fill the inbox; the miss is
  logged and the account is still made

## 4. The pages (#325)

- [x] 4.1 Add `/signup`: a form with a first name, a last name, an email
  address and a password, which says what went wrong when the endpoint
  refuses it
- [x] 4.2 Add `/reader/verify`, where the confirmation link lands: it shows
  the reader that the address is verified and offers the way on; an expired
  link offers another
- [x] 4.3 Reword the sign-in page: it says "Sign in", it offers a way to
  create an account, and it no longer offers a request for rights

## 5. The pages that were kept for precentors (#325)

- [x] 5.1 Open `/precent` to every signed-in reader — the middleware and the
  page ask only for a session; there was no role gate to remove
- [x] 5.2 Correct the wording that calls the reader of the plan a
  "precentor", in the plan's own copy and in the spec delta

## 6. The record (#325)

- [x] 6.1 Add the workstream to `docs/roadmap.md` and the change to
  `openspec/changes/README.md`
- [x] 6.2 Run the full test suite and the type check; the failures are the
  pre-existing ones on `master` (checked against the main checkout)
