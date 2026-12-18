# Proposal

## Why

The committed `docker-compose.yml` still publishes the psalter database on every interface of the host (`5435:5432`), while the container that is actually running on both hosts is bound to loopback only. The file and the running container disagree, and the file is the one that would be used the next time the container is recreated — on the production VPS that would re-expose the database on the host's public interface.

The same file also hard-codes the production env-file path (`env_file: /home/services/.env.production`), so it cannot be used as-is on the development box. The obvious fix — pointing it at a local `.env` — is the change that broke issue #134: on a non-empty volume the container keeps its old password, the database comes up silently with the wrong credentials, and the nightly backup fails for 27 days before anyone notices.

## What Changes

- The committed compose file binds the database port to loopback: `127.0.0.1:5435:5432`. This is safe on both hosts — the VPS's own consumers (PM2, the backup script) reach the database over loopback, and the development box's container is already bound this way.
- The env file becomes an explicit, interpolated path with the production path as the default: `env_file: ${PSALTER_DB_ENV_FILE:-/home/services/.env.production}`. Neither host's path is implied by the file's contents any more, and the default is the production path, so a host that sets nothing gets the safe answer rather than a dev path.
- The repository records how each host sets `PSALTER_DB_ENV_FILE`, and what a deliberate `docker compose up -d` on either host must be followed by.

## Capabilities

### New Capabilities

- `deploy/db-port-binding`: the psalter database container is bound to loopback only, and its credentials come from an explicitly configured env file whose default is the production path.

### Modified Capabilities

None.

## Impact

- **`docker-compose.yml`** — one-line port binding change and one-line env-file change.
- **The development box's `psalter-db` container** — it must be given `PSALTER_DB_ENV_FILE=.env` before it is next recreated, or it will read the production env path that does not exist on that box.
- **The production `psalter-db` container** — *not* recreated by this change. The running container is already bound to loopback; this change makes the file match the running reality and pins it there. Recreating it is a deliberate operation on the VPS and is out of scope here.
- **No application code.** `DATABASE_URL` is unchanged, and the port number is unchanged — only the interface it is published on, and where the container's credentials come from.
- **The nightly backup** (`mirkanu/psalter-db-backup`) is unaffected: it authenticates with `PSALTER_DB_PASSWORD` from `/home/services/.env.production`, which the default keeps pointing at.
