# deploy/db-port-binding Specification

## Purpose

Covers how the psalter's PostgreSQL container is published and where it takes its credentials from, so that the database is never exposed on a host's public interface and never silently comes up with the wrong password.

## Requirements

### Requirement: The database port is published on loopback only
The psalter's database container SHALL publish its port on the loopback interface of the host only. The port SHALL NOT be published on every interface of the host, and the committed compose file that defines the container SHALL be the one that says so.

#### Scenario: The committed compose file binds the port to loopback
- **WHEN** the compose file that defines the psalter database container is read
- **THEN** the database's port mapping names the loopback interface explicitly
- **AND** no port mapping for the database names a wildcard or the host's public address

#### Scenario: A host recreates the container from the committed file
- **WHEN** the database container is recreated on a host from the committed compose file
- **THEN** the database is reachable on that host over loopback
- **AND** the database is not reachable on that host from another host

#### Scenario: The application's own consumers still reach the database
- **WHEN** the application or the nightly backup on the host connects to the database
- **THEN** the connection succeeds over loopback
- **AND** the database's port number and credentials are unchanged

### Requirement: The database container's env file is configured explicitly
The compose file that defines the psalter database container SHALL take the path of the container's env file from an explicit configuration value, and that value SHALL default to the production env file path. The compose file SHALL NOT name the development box's local env file as its value. The container's database password SHALL continue to come from `PSALTER_DB_PASSWORD` in the environment the compose command runs in.

#### Scenario: A host that configures nothing gets the production env file
- **WHEN** the database container is started on a host where the env-file path is not configured
- **THEN** the container reads its environment from the production env file path

#### Scenario: The development box configures its own env file
- **WHEN** the database container is started on the development box, where the env-file path is configured to the box's local env file
- **THEN** the container reads its environment from that local env file
- **AND** the container starts with the credentials the development box's database expects

#### Scenario: The credentials are not implied by the file's contents
- **WHEN** the compose file is read without knowing which host it is running on
- **THEN** the env file it names is the production one
- **AND** no host-specific env path is hard-coded to a development-only location

#### Scenario: The database password still comes from the environment
- **WHEN** the database container is started
- **THEN** the password it is given is `PSALTER_DB_PASSWORD` from the environment the compose command runs in
- **AND** the global `POSTGRES_PASSWORD` is not used for the psalter database
