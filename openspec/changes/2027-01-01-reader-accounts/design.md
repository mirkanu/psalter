# Design

## The shape of the work

Issue #325 asked for public accounts. The operator revised it: anyone may
create an account, the operator is told about every one of them, and the
pages that were kept for precentors open to every signed-in reader. This
change is the accounts half. The per-reader data — favourites, notes, the
reader's own tune for a psalm — is the
[`reader-personal-library`](../2027-01-01-reader-personal-library/) change,
which depends on this one.

## D1 — The sign-up is the site's own, not Better Auth's

Better Auth's sign-up route is closed: `disableSignUp: true`. It stays
closed. The site's own endpoint creates the account instead, and it is the
only route that can.

The reason is the two names. Better Auth's `user` table has one `name`
column, and its sign-up route would give a reader who typed one name a
one-name account. The operator asked for a first name **and** a last name,
both required — which is a rule about what the reader submitted, and it
belongs in the endpoint that reads the submission.

So the endpoint takes `firstName`, `lastName`, `email` and `password`,
requires the two names to be present and non-blank, and then creates the
Better Auth user through the server API (`auth.api.signUpEmail`) with the
two names joined into the `name` column.

The alternative — an `additionalFields` on the `user` model, with
`firstName` and `lastName` as columns of their own — would keep the two
names apart in the database. It would also need a migration to the `user`
table, which the deploy path does not push, and a second set of columns
that only the sign-up route and the operator's email would ever read. The
joined name is what every other part of the site already shows.

**Consequence:** the two names are stored as one string. They are asked for
separately, and they are checked separately, but they are kept together.
The operator's email shows them separately because that email is written
for a person, not for a database.

## D2 — The new account is created with `role: 'user'`

Better Auth's admin plugin gives a new account the role `defaultRole`,
which the plugin defaults to `user`. The `admin` plugin's `databaseHooks`
set that role explicitly, so the Drizzle column's default of `precentor`
never applies to an account made through the admin plugin's own paths.

The site's sign-up goes through `auth.api.signUpEmail`, which is *not* an
admin-plugin path — it is the ordinary sign-up route, which the plugin's
hook also wraps. The role it sets is `user`. That is the role the site's
own permission checks treat as "an ordinary account": the middleware's
`/dev` and `/api/dev` gates want `admin`, and nothing else in the site
asks for `precentor` today.

**Consequence:** the `precentor` role survives on the three accounts that
have it, and the operator can still make new `precentor` accounts by hand
from `/dev/accounts`. New accounts made by a visitor are `user`.

## D3 — The operator is told when the account is made

The operator asked to be emailed on **every** account creation, with the
account's details. That is what the site does: the notification goes out as
soon as the account exists, and it names the account — first name, last
name, email address, the date.

The account is created, the reader is signed in, and the notification is
sent in the same request. Nothing waits on anything else.

**The flood.** A public endpoint that sends an email can be used to fill the
operator's inbox. Three things stand between it and that, and they are
deliberately short of "the reader must verify first", because the operator
asked to hear about every account:

- the per-address rate limit (D6) — twenty sign-ups an hour from one
  address;
- a **global hourly cap** on how many notifications may go to the operator.
  The cap is a backstop against a flood from many addresses, not the normal
  path; the church's own traffic is nowhere near it. When the cap is hit,
  the account is still created and still listed in `/dev/accounts`, and the
  miss is logged loudly, so the operator loses nothing but an email;
- the notification is fire-and-forget and never fails the sign-up.

**A reader may confirm their address, and it is worth having.** Better Auth's
`emailAndPassword.requireEmailVerification` is a global switch, and turning
it on would lock out the three existing accounts, none of which has
`email_verified` set. So the confirmation is the site's own: a token in a
table of its own, a link to `/reader/verify?token=…`, and a
`verified_at` on the account.

Nothing is gated on it. The reader is signed in at sign-up and may read,
sing, and keep their library straight away. What the confirmation buys is
two things: the reader can be reached later — a reader who forgets their
password can only be helped if the site can write to their address — and
the operator can see, in `/dev/accounts`, which of the addresses are real.

**Consequence:** an account that is never confirmed is still an account,
still announced, and still listed for the operator. The confirmation is a
courtesy the reader is offered, not a gate.

## D4 — The verification token lives in a table of its own

Better Auth has a `verification` table and its own token format for email
verification. Its `sendVerificationEmail` hook fires on its own sign-up and
send-verification routes, and its `requireEmailVerification` gate is
global — the thing D3 says we cannot use.

So the token is ours: a row in `reader_verifications` with the user, the
token, and the time it expires. The site already has this pattern —
`src/lib/custom-plan-schema.ts` creates its tables on demand, because the
deploy path does not push the schema, and `src/lib/tune-fit-feedback-schema.ts`
and `src/lib/recording-health-schema.ts` do the same. The new tables follow
it.

The token is 32 bytes of `crypto.randomBytes`, hex-encoded, and it is
compared in constant time. It expires in 24 hours. A confirmed address has
its tokens deleted, so a link cannot be replayed.

**Why does the site's own code make the account at all, rather than
Better Auth's sign-up route?** Because that route is closed —
`disableSignUp: true` — and it accepts one `name` for the whole account.
The site's own route reads the two names separately, checks both, and then
creates the account through the admin plugin's server-side `createUser`,
which sets the role explicitly. The reader is signed in by the same
request, and the session cookie is copied onto the response.

## D5 — The two names are also kept apart, for the operator's email

The operator's email names the account: the first name, the last name, the
email address, the date. The joined `name` column would give the email
`"John Smith"` and the email would have to split it again — badly, for
names with more than two parts, and worse for a reader whose last name
contains a space.

So the sign-up endpoint keeps the two names apart in a table of its own:
`reader_accounts`, one row per user, with `first_name`, `last_name` and the
addresses the account was made with. It is written once, at sign-up, and
read by the operator's email.

**Why not columns on `user`?** Same reason as D1: the deploy path does not
push a schema change to a table Better Auth owns, and Better Auth's
drizzle adapter maps fields by name — an extra column that Better Auth
does not know about is a column it will not fill.

## D6 — The sign-up endpoint is rate-limited, and the operator's inbox has a backstop

A public endpoint that creates accounts and sends email is an endpoint that
can be used to fill the operator's inbox. Two things stand between it and
that:

- the existing in-memory rate limiter (`src/lib/rate-limit.ts`) caps the
  sign-ups from one address — twenty an hour, which is well above what a
  person does and well below what a script does. The key is the client's
  address, so a household or a church's wifi shares one budget: twenty is
  set so a family signing up together is not turned away, while the
  operator's inbox is protected by the global cap above rather than by
  this one;
- the global hourly cap on notifications to the operator, described in D3.

The rate limiter is per-address and in-memory, which is the right shape for
this app: one long-lived Node process, no Redis, and the counters reset on
a redeploy.

**The endpoint does not reveal whether an address is already registered.**
The sign-up answers 400 with a plain "that email address is already in use"
only to a request that got that far; a request that fails the rate limit
gets 429, and every other failure is a plain error. There is no
enumeration oracle beyond what Better Auth itself already returns.

## D7 — `/precent` opens by removing a gate, not by adding one

The middleware's `/precent` branch already asks only for a session — there
is no role check on it. What stands in the way of an ordinary reader is
elsewhere:

- the sign-in page says "Precentor sign in" and offers a request-for-rights
  button that opens the feedback form;
- the sign-up route is closed, so there is no way to become a reader at
  all.

So this change removes the request-for-rights button, rewords the sign-in
page, and opens the sign-up route. There is no new gate to add and no
role check to relax.

`/precent/[id]` and `/precent/[id]/sing/[pos]` stay unprotected, as the
operator asked.

## D8 — The reader's own plan is already open to every signed-in member

The plan is keyed on the reader's own account, and the endpoint that serves
it (`/api/custom-plan/plan`) asks only for a session. Nothing about it
knows or cares about a role.

What is left is wording: the plan's spec and its sign-in copy call the
reader a "precentor". The change corrects the wording and leaves the
behaviour alone.

## The tables

Two tables, created on demand by `src/lib/reader-accounts.ts`, in the
pattern of `src/lib/custom-plan-schema.ts`.

### `reader_accounts`

| Column | Type | Meaning |
|---|---|---|
| `user_id` | text, primary key, → `user.id` | the account |
| `first_name` | text, not null | the first name the reader gave |
| `last_name` | text, not null | the last name the reader gave |
| `created_at` | timestamp, not null | when the account was made |
| `verified_at` | timestamp | when the address was confirmed |

### `reader_verifications`

| Column | Type | Meaning |
|---|---|---|
| `token` | text, primary key | the token in the link |
| `user_id` | text, not null, → `user.id` | whose address it confirms |
| `expires_at` | timestamp, not null | when it stops working |
| `created_at` | timestamp, not null | when it was made |

A confirmation that has been used has its row deleted. There is no
"used_at" column, because a used row is not a row.

## The operator's email

`src/lib/reader-account-email.ts` follows the shape of
`src/lib/feedback-email.ts`: the payload is built by a pure function, the
send is fire-and-forget, and it never throws. The address is
`PSALTER_FEEDBACK_TO_ADDRESS`, defaulting to `manuelkuhs@gmail.com` — the
same address the feedback form writes to, so the operator has one inbox for
the site's mail.

The body names the account: first name, last name, email address, and the
date it was created.

The reader also gets an email, with the link that confirms their address.
It is sent by the same module, through the same `sendEmail` wrapper, and it
fails just as quietly: a reader whose mail does not arrive has still made an
account, and can ask for another link.

## The routes

| Route | Method | What it does |
|---|---|---|
| `/api/reader/signup` | POST | creates the account, signs the reader in, tells the operator |
| `/api/reader/verify` | GET | confirms the address |
| `/api/reader/resend-verification` | POST | sends the confirmation again |
| `/signup` | page | the form |
| `/reader/verify` | page | where the confirmation link lands |

### The sign-up endpoint

`POST /api/reader/signup` with a JSON body of `firstName`, `lastName`,
`email` and `password`.

- **400** — the body is not JSON, or a field is missing or blank. The
  message says which field.
- **429** — the rate limit is reached. `Retry-After` says for how long.
- **400** — the address is already registered.
- **500** — anything else.

It answers 201 with the reader's id, and it sets the session cookie, so
the reader is signed in the moment the account exists. The session is
created by Better Auth's own sign-in route, called from the server with the
password the reader just chose, and the cookie it sets is copied onto the
response.

### The confirmation endpoint

`GET /api/reader/verify?token=…` confirms the address, deletes the token,
and redirects to the page the reader came from.

A token that is unknown or expired is answered with a page that says so,
not with an error the reader cannot act on.

### The resend endpoint

`POST /api/reader/resend-verification` with a body of `email` sends the
confirmation again. It answers 200 whether or not the address has an
account, so it cannot be used to find out who is registered.
