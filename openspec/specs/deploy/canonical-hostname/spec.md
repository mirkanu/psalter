# deploy/canonical-hostname Specification

## Purpose

Covers the requirement that the psalter is served at its canonical address
`psalter.cprc.co.uk` — from the production origin, with the previous
hostname redirecting to it, with edge caching behaviour identical to the
previous hostname's, and with no change of any kind to the other hostnames on
the `cprc.co.uk` zone.

## Requirements

### Requirement: The canonical hostname serves the psalter
The system SHALL serve the psalter at `https://psalter.cprc.co.uk`, with the
same routes, content and behaviour as the production origin. The origin
behind that hostname SHALL be the same production origin that serves the
previous hostname.

#### Scenario: A psalm page loads on the canonical hostname
- **WHEN** a visitor requests `https://psalter.cprc.co.uk/psalms/9`
- **THEN** the response is the psalm page served by the production origin,
  and not an error page

#### Scenario: The canonical hostname is not the old site
- **WHEN** a visitor requests `https://psalter.cprc.co.uk`
- **THEN** the response is served by this application, and the response body
  does not carry the legacy site's marker

### Requirement: The canonical hostname is served through the congregation's own Cloudflare zone
The canonical hostname SHALL be served through the Cloudflare account that
owns the `cprc.co.uk` zone, so that the zone's own DNS, TLS and edge
configuration govern it.

#### Scenario: The hostname resolves within the zone's own account
- **WHEN** the DNS record for `psalter.cprc.co.uk` is inspected
- **THEN** it is a record in the `cprc.co.uk` zone, resolving to the
  production origin

#### Scenario: The hostname is served over TLS without a manual certificate
- **WHEN** a visitor connects to `https://psalter.cprc.co.uk`
- **THEN** the connection is served with a valid certificate covering that
  hostname, with no manual certificate installation on the origin

### Requirement: The previous hostname redirects to the canonical hostname
Requests to the previous hostname SHALL receive a permanent redirect to the
canonical hostname, preserving the request path and query string.

#### Scenario: A deep link on the previous hostname is redirected
- **WHEN** a visitor requests `https://psalter.gsdlabs.dev/psalms/9`
- **THEN** the response is a permanent redirect to
  `https://psalter.cprc.co.uk/psalms/9`

#### Scenario: A query string is preserved
- **WHEN** a visitor requests the previous hostname with a query string
- **THEN** the redirect target carries the same query string

### Requirement: Edge caching behaviour at the canonical hostname matches the previous hostname
The `cprc.co.uk` zone SHALL carry the same cache rules for the canonical
hostname that the `gsdlabs.dev` zone carries for the previous hostname,
including the rule that excludes mutable per-user precenting data from the
edge cache.

#### Scenario: A cacheable route is held at the edge
- **WHEN** a request is made for a route family that the previous hostname
  held at the edge for a year
- **THEN** the same route family is held at the edge for a year on the
  canonical hostname

#### Scenario: Precenting sets are not edge-cached
- **WHEN** a request is made for a per-user precenting set
- **THEN** the response is not served from, or stored in, the edge cache

### Requirement: No other hostname on the zone is affected
Every change made for the canonical hostname SHALL be scoped to that
hostname. No other hostname, record or setting on the `cprc.co.uk` zone
SHALL change.

#### Scenario: A cache rule cannot match another hostname
- **WHEN** a cache rule is created for the canonical hostname
- **THEN** its condition names that hostname explicitly, so that a request
  to a different hostname on the same zone cannot match it

#### Scenario: Mail and hosting hostnames are unchanged
- **WHEN** the change is complete
- **THEN** the mail, hosting and autodiscover hostnames, the MX record and
  the SPF, DKIM and DMARC records on the zone are byte-for-byte what they
  were before the change

#### Scenario: The isolation diff is the acceptance test
- **WHEN** the change is verified
- **THEN** a before-and-after comparison of the other hostnames' responses
  shows no difference

### Requirement: The application identifies itself by the canonical hostname
The application SHALL resolve its absolute metadata URLs against the
canonical hostname, and SHALL accept the canonical hostname as a trusted
origin for authentication. It SHALL NOT emit any absolute URL carrying the
previous hostname, other than the R2 image CDN hostname.

#### Scenario: An absolute metadata URL points at the canonical hostname
- **WHEN** a page's metadata is generated
- **THEN** every absolute URL it emits carries the canonical hostname

#### Scenario: No absolute URL carries the previous hostname
- **WHEN** any page on the canonical hostname is rendered
- **THEN** the rendered HTML contains no absolute URL pointing at the
  previous hostname, except the R2 image CDN hostname

#### Scenario: The page's own canonical link is unchanged
- **WHEN** a page is rendered on the canonical hostname
- **THEN** it emits the same `rel="canonical"` and `og:url` tags it emitted
  before this change, or none, as before — the change moves the hostname a
  URL is resolved against, it does not add or remove metadata tags

#### Scenario: A precentor can sign in on the canonical hostname
- **WHEN** a precentor signs in or requests a password-reset link while
  using the canonical hostname
- **THEN** the request is accepted and the emailed link points at the
  canonical hostname

### Requirement: The deploy purges the canonical hostname's edge cache
After a production deploy puts the new build live, the system SHALL purge
the edge cache for the canonical hostname, in the zone that serves it,
using a credential scoped to that zone. The purge SHALL be prefix-scoped to
the canonical hostname and SHALL NOT purge the whole zone.

#### Scenario: A deploy leaves no stale edge entry at the canonical hostname
- **WHEN** a production deploy completes and the server is serving the new
  build
- **THEN** the edge cache for the canonical hostname contains no entry
  cached before the deploy

#### Scenario: The purge cannot affect another hostname
- **WHEN** the deploy purges the edge cache
- **THEN** no cache entry belonging to another hostname on the same zone is
  removed

#### Scenario: The purge uses a credential scoped to that zone
- **WHEN** the purge credential is used for an operation that would modify
  the zone, its DNS records, its settings, its cache rules, or any account
  resource
- **THEN** the operation is refused

### Requirement: The previous hostname can be restored
The DNS record that served the legacy site SHALL be retained until the
canonical hostname is proven, so that the cutover can be reversed without
recreating it from memory.

#### Scenario: The legacy record is available for rollback
- **WHEN** the cutover needs to be reversed
- **THEN** the previous DNS record for `psalter.cprc.co.uk` can be restored
  from the value recorded before the change
