# deploy/edge-cache-invalidation Specification

## Purpose

Covers the requirement that a production deploy leaves the Cloudflare edge cache for the canonical hostname `psalter.cprc.co.uk` consistent with the build slot that is live, so that no visitor is served HTML from the edge that references JavaScript chunks the live build does not contain.

The psalter's canonical zone is the `cprc.co.uk` zone (`ca30892f5443fae70f0f86e75639af8f`). That zone also carries the congregation's mail and hosting on other hostnames, so the purge is scoped to the `psalter.cprc.co.uk/` prefix within it and never to the whole zone.

## Requirements

### Requirement: Edge cache purged after the server serves the new build
After a production deploy restarts the server on the newly swapped build slot, the system SHALL purge the Cloudflare edge cache for the `psalter.cprc.co.uk` hostname. The purge SHALL be scoped to the `psalter.cprc.co.uk/` prefix in the `cprc.co.uk` zone and SHALL NOT purge the entire zone.

#### Scenario: Deploy leaves no stale edge entry
- **WHEN** a production deploy completes and the server is serving the new build
- **THEN** the Cloudflare edge cache for the `psalter.cprc.co.uk` hostname contains no entry cached before the deploy

#### Scenario: Other hostnames on the zone are untouched
- **WHEN** a production deploy purges the edge cache
- **THEN** no cache entry belonging to another hostname on the `cprc.co.uk` zone is removed

### Requirement: Purge happens only once the server serves the new build
The system SHALL NOT purge the edge cache at any point where the origin server is still serving the build that was live before the deploy. The purge SHALL happen after the server restart that puts the new build live.

#### Scenario: Purging before the restart would re-cache the old build
- **WHEN** the edge cache were purged while the origin server was still serving the previous build
- **THEN** the next visitor's request would cause the edge to cache the previous build's HTML, leaving the stale entry in place

#### Scenario: Purging after the restart caches the new build
- **WHEN** the edge cache is purged after the server has been restarted on the new build
- **THEN** the next visitor's request causes the edge to cache the new build's HTML

### Requirement: Purge is preceded by a check that the new build is live
Before purging, the system SHALL check that the origin server reports the newly built build identifier. If it does not, the system SHALL abort without purging, because a purge against an origin still serving the previous build would re-cache that previous build.

#### Scenario: The restart has not taken effect
- **WHEN** the origin server still reports the previous build identifier
- **THEN** the deploy aborts and reports that the new build is not live, and does not purge the edge cache

#### Scenario: The new build is live
- **WHEN** the origin server reports the identifier of the build that was just deployed
- **THEN** the deploy proceeds to purge the edge cache

### Requirement: Purge failure is reported and the deploy does not report success
If the edge cache purge fails, the system SHALL report the failure, SHALL exit with a non-zero status, and SHALL name the manual remediation. The system SHALL NOT report the deploy as successful.

#### Scenario: Purge cannot reach Cloudflare
- **WHEN** the edge cache purge does not succeed
- **THEN** the deploy exits with a non-zero status and states that the edge cache may still hold pre-deploy HTML

#### Scenario: Purge fails after the deploy is already live
- **WHEN** the build slot has been swapped and the server restarted, and the purge then fails
- **THEN** the deploy reports that the new build is live but the edge cache is stale, and names the command that purges it by hand

### Requirement: Purge uses a least-privilege credential
The system SHALL perform the purge with a credential whose only permission is cache purge on the `cprc.co.uk` zone. The credential SHALL NOT be able to modify the zone, its DNS records, its settings, its cache rules, or any Cloudflare account resource.

#### Scenario: The credential cannot modify the zone
- **WHEN** the purge credential is used for an operation that would modify the zone or anything on it
- **THEN** the operation is refused

#### Scenario: The credential can only purge
- **WHEN** the purge credential is used to purge the cache for the `psalter.cprc.co.uk` hostname
- **THEN** the purge succeeds

#### Scenario: Credential value is never written to the transcript
- **WHEN** the deploy performs the purge
- **THEN** the credential value is neither printed nor echoed into the deploy log, nor visible in the process list of the running purge

### Requirement: Purge is runnable independently
The system SHALL provide a way to purge the edge cache without running a full deploy, so that a stale cache can be cleared by hand.

#### Scenario: Manual purge
- **WHEN** an operator runs the purge on its own
- **THEN** the edge cache for the `psalter.cprc.co.uk` hostname is purged and the outcome is reported, without building or restarting anything
