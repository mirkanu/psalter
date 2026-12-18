# Tasks

## 1. The compose file

- [x] 1.1 Bind the database port to loopback in `docker-compose.yml` — change `ports: - "5435:5432"` to `ports: - "127.0.0.1:5435:5432"` — and verify the rendered configuration names the loopback interface and no wildcard (`docker compose config | grep -A2 ports`).
- [x] 1.2 Make the container's env-file path explicit in `docker-compose.yml` — change `env_file: /home/services/.env.production` to `env_file: ${PSALTER_DB_ENV_FILE:-/home/services/.env.production}` — and verify the rendered configuration resolves to the production path when `PSALTER_DB_ENV_FILE` is unset, and to the configured path when it is set.

## 2. Documentation

- [x] 2.1 Record in `AGENTS.md` how each host configures `PSALTER_DB_ENV_FILE` (the development box sets it to `.env`; the production host sets nothing and takes the default), and verify the text names both hosts and the variable.
- [x] 2.2 Record in `AGENTS.md` what a deliberate `docker compose up -d` on either host must be followed by — a `SELECT 1` with the credentials that host's env file names — and why (the volume's stored password wins, so a mismatch fails silently rather than loudly). Verify the text names the symptom that issue #134 recorded.
- [x] 2.3 State in the same section that this change does not recreate the production container, and that recreating it there is a deliberate operator action. Verify the statement is present.
- [x] 2.4 Record in the same section that the two hosts' containers are **not** managed the same way — the production one is compose-managed (project `psalter`, volume `psalter_psalter_db_data`), the development box's is a plain `docker run` container on the volume `psalter-db-data` — and that `docker compose up -d db` on the development box would therefore attach an empty volume under the running container's name. Verify the text names both volume names and the consequence.
- [x] 2.5 Record in the same section that the container's `POSTGRES_PASSWORD` comes from the **environment** the compose command runs in (`${PSALTER_DB_PASSWORD}`), not from the env file, and that the global `POSTGRES_PASSWORD` in `/home/services/.env.production` does not authenticate to `psalter-db`. Verify the text names the source of the password and the wrong one to avoid.

## 3. Verification

- [x] 3.1 Add `scripts/check-db-compose.sh`, which asserts that the committed compose file names the loopback interface for the database port and that its env-file path is the interpolated form with the production path as the default; verify the script exits 0 on the committed file and fails when run against a copy with either change reverted.
- [x] 3.2 On the development box, confirm the database currently accepts the credentials in the local `.env` (connect over TCP and run `SELECT 1`) *before* touching anything — verify the connection succeeds and that the database still holds its rows.
- [x] 3.3 On the development box, verify the compose configuration **as rendered, without recreating any container**: with `PSALTER_DB_ENV_FILE=.env` set, `docker compose config` resolves the env file to the box's `.env` and the port to `127.0.0.1:5435`; with it unset, it resolves to the production path. Verify the running `psalter-db` container is already healthy and loopback-bound, and that its volume is still `psalter-db-data`.
- [x] 3.4 Verify the preview still reads the database — the psalm listing and a single psalm page on `psalter-beta.gsdlabs.dev` both load with content (HTTP 200) — and that the site's own `DATABASE_URL` and the database's row counts are unchanged.
- [x] 3.5 Verify the production host is untouched: the production `psalter-db` container's start time, port binding, compose labels and volume are unchanged by this change, and the VPS's checkout still carries only its own pre-existing port-binding difference.

## Workflow follow-up

- Merge to `master` through a pull request, then deploy the preview (`psalter-preview deploy`) for the operator's sign-off. Production stays alone until the operator says so.
- Recreating the production `psalter-db` container from the committed file is a deliberate operator action on the VPS, with the `SELECT 1` check from task 2.2 as its verification. It is not part of this change.
