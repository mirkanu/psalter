# Design

## Context

Two hosts run the psalter's PostgreSQL container from the same compose file:

| Host | Path to the checkout | Where the container's env comes from | How the port is bound today | How the container is managed |
|---|---|---|---|---|
| Production (Hetzner VPS) | `/home/services/psalter` | `/home/services/.env.production` | `127.0.0.1:5435:5432` (uncommitted, matches the running container) | `docker compose` — project `psalter`, volume `psalter_psalter_db_data` |
| Development (gsd-dev box) | `~/projects/psalter` | a local `.env` | `127.0.0.1:5435:5432` (the running container) | a plain `docker run` container — no compose labels, volume `psalter-db-data` |

That last column is load-bearing, and it was found while implementing this change rather than planned into it. The two hosts' containers are **not** managed the same way, and the development box's volume is not the one the committed compose file would create (`psalter_db_data` under the compose project, i.e. `psalter_psalter_db_data`).

The committed file says neither: it names the production env path and binds the port on every interface. So the file is wrong for the development box, and wrong for the production host's actual exposure.

The failure mode that makes this worth doing carefully is the one issue #134 records. The compose file's `env_file` is what the container's `POSTGRES_PASSWORD` comes from, but on a non-empty volume the password already stored in the volume wins — the container comes up, accepts the *old* password, and the nightly backup, which authenticates with `PSALTER_DB_PASSWORD` from `/home/services/.env.production`, fails with `password authentication failed for user "postgres"`. Nothing crashes; the backup simply stops working, and it went unnoticed for 27 days.

The development box's `docker-compose.yml` was also modified and left uncommitted earlier in 2026; that modification was later discarded by a `git reset --hard`, and its `env_file: .env` half is not present anywhere now.

## Goals / Non-Goals

**Goals:**

- Make the committed file describe the container that is actually running on both hosts.
- Keep the production env path as the answer a host gets when it configures nothing.
- Make the development box's local env file reachable by the same committed file.
- Leave a written procedure for what to check after the container is deliberately recreated on either host.

**Non-Goals:**

- Recreating, restarting or otherwise touching the production database container. That is a deliberate operation on the production host and is not part of this change.
- Changing the database's port number, its credentials, its volume, or its `DATABASE_URL`.
- Changing the nightly backup workflow in `mirkanu/psalter-db-backup`.
- Reconciling the development box's running container with the file — see the migration plan.

## Decisions

**Bind to `127.0.0.1:5435:5432` rather than removing the port mapping entirely.** Both hosts' consumers — PM2 on the VPS, the backup script, and the application on the development box — reach the database over loopback, so the mapping is still needed. Removing it would put every consumer on the host into a different network path for no gain.

*Alternative considered:* publishing on `0.0.0.0` and relying on the firewall. Rejected: Docker publishes ports ahead of `ufw`, so a container bound to `0.0.0.0` is reachable from the internet whatever the firewall says — the same mistake that the old VPS's Portainer instance was.

**Interpolate the env path with the production path as the default, rather than committing the development box's `.env`.** `${PSALTER_DB_ENV_FILE:-/home/services/.env.production}` means the file's default answer is the safe one, and neither host is implied by the file's contents.

*Alternative considered:* committing `env_file: .env` and overriding it per host with a second compose file. Rejected: it makes the development-only path the committed default, which is exactly the mistake issue #134 describes — a production deploy of that file would look for a `.env` next to the compose file, not find it, and the container would come up with the volume's old password.

*Alternative considered:* removing `env_file` entirely and passing the password only through `environment:`. Rejected: it changes where the credential comes from for both hosts, and the volume-password-wins behaviour means a mismatch fails silently rather than loudly. Keeping the existing shape and only making the path explicit is the smallest change that removes the ambiguity.

**Document the per-host configuration rather than encode it in the compose file.** The development box sets `PSALTER_DB_ENV_FILE=.env` in the environment it starts the container from; the production host sets nothing and gets the default. This keeps the committed file identical on both hosts, which is the property that makes the file's contents meaningful.

**Leave the password's source alone.** The container's `POSTGRES_PASSWORD` comes from `${PSALTER_DB_PASSWORD}` in the compose file's `environment:` block, i.e. from the environment the compose command runs in — *not* from the `env_file`. The production host's `.env.production` also carries a global `POSTGRES_PASSWORD`, which does **not** authenticate to `psalter-db`; the psalter database's password is `PSALTER_DB_PASSWORD`, and the running production container's password is that one (verified: the two match, and `PSALTER_DB_PASSWORD` authenticates over TCP to the production database). This change does not move the password into the env file, because doing so would be a credential-source change on the production host with a silent failure mode — exactly the class of change this change exists to avoid. It is recorded as a known requirement of any recreation instead.

## Risks / Trade-offs

[The production container is recreated from the committed file before the host's environment is checked] → The default is the production path, so a production host that sets nothing gets the right file. A host that has set `PSALTER_DB_ENV_FILE` to a development path is a host whose environment has been changed deliberately; the procedure in the migration plan says to check it before recreating the container.

[The development box's container is recreated without `PSALTER_DB_ENV_FILE` set] → It would look for `/home/services/.env.production`, which does not exist on that box, and the container would come up with the volume's old password. The migration plan makes "set the variable, then recreate, then verify the password" the recorded order, and the change does not recreate the container itself.

[The change looks like it re-exposes or re-hides the production database] → It does neither. The production container's binding is not touched, and the committed file now matches it.

## Migration Plan

1. Change the committed compose file: the port binding and the interpolated env path.
2. Record, in the repository, the per-host configuration, the verification each host needs, and the fact that the two hosts' containers are not managed the same way.
3. Verify on the development box **by rendering the compose configuration**, not by recreating anything: with `PSALTER_DB_ENV_FILE=.env` set, `docker compose config` must resolve the env file to the box's `.env` and the port to loopback; and the running container must already be loopback-bound and healthy.
4. Leave the production container alone. The file on the VPS changes only when that host pulls the commit; the container is not recreated, so nothing on production changes behaviour.

**Why the development box's container is not recreated.** It is a plain `docker run` container with the volume `psalter-db-data`; the committed compose file would attach `psalter_psalter_db_data` — a different, empty volume — under the container name `psalter-db`, which the running container already holds. A `docker compose up -d db` on that box would therefore either fail on the name clash or replace the container with one backed by an empty database, and the preview would come back with no psalms. Recreating it would need the compose file's volume to be declared as the existing external volume, which is a separate change about how the development box's database is managed, and it is not this one.

**Rollback:** revert the commit. The production container is unaffected either way, so rollback is a one-line revert with no operational step.

## Open Questions

None. The one genuinely unknown — whether the operator wants the production container recreated to match the file — is deliberately left to them as a deliberate operation, and it does not change the specs, the approach, or the task breakdown.
