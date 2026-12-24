# USYD-814 — same-origin staging session boundary (candidate, unmounted)

Operational follow-up to USYD-112 / USYD-T0067 and USYD-119 / USYD-T0074.
Contract producer: implemented v0.3.0; endpoints POST /api/v1/auth/login,
GET /api/v1/me, POST /api/v1/auth/logout, and Sanctum CSRF bootstrap
infrastructure GET /sanctum/csrf-cookie. No new API operation or proposed
contract. IAM and deployment approvals remain required.

2026-12-24 observed direct staging API returned 204 for the CSRF bootstrap
and 401 for anonymous profile. The same paths at the staging Web hostname
returned 404. Both upstream cookies had Domain=.mavvix.com; a host-only
session boundary is not ready. Existing closed Web smoke 8/8 passes, but
strict deployed-commit verification fails for the six HTML pages.

This candidate is deliberately **not** a Next.js route handler, rewrite,
public login page, environment toggle, reverse proxy deployment, or production
configuration. It is a standalone Request/Response boundary for
independent IAM and infrastructure review. Its fixed HTTPS upstream is
staging only. It accepts no caller-provided URL/hostname or arbitrary
paths, methods, or queries, forwards the two named session cookies only,
checks same-origin request metadata and requires a CSRF header for POST.
Laravel remains authoritative for all CSRF, credentials, roles and session
ownership; the boundary does not infer acceptance from headers or status.
It never follows redirects, logs credentials or rewrites an unsafe cookie.
It checks each Set-Cookie separately and rejects Domain (even an exact domain),
missing Secure/Path=/, improper HttpOnly, unsupported SameSite, unexpected
cookies and duplicates. Error responses generated at this boundary contain
no upstream detail. The upstream transport is platform TLS-verified fetch.
Responses are bounded, uncached, and preserve only JSON media/language and
approved cookies. No authenticated endpoint currently mounts this boundary.

Run `node --test tests/unit/staging-session-ingress.test.mjs` (Node 22 in CI).
Tests exercise the actual boundary using controlled Fetch/Response fixtures,
not live account tests. An independent reviewer must assess the appropriate
staging ingress (app-level route or hardened infrastructure alternative),
the normalized request URL/trusted ingress headers, the transport/network
timeout and limits at the outer gateway, and error/response semantics before
mounting. Same-origin checks are not substitutes for server authorization.

Before activation, separately approved staging-only configuration must use
host-only session cookies (SESSION_DOMAIN=null), Secure and HttpOnly session
cookie, readable XSRF cookie, SameSite=Lax/Strict, exact stateful origin,
trusted HTTPS forwarding, isolated session/storage, and remove old
broad-domain staging cookies via a reviewed transition. This candidate rejects
new broad-domain cookies but cannot determine the scope of old inbound cookies
from their Cookie header. Do not silently rewrite them or modify production.
Ingress must expose only the four method/path pairs above, with no broad
proxy or arbitrary origin. Ensure no route deployment until owner/infrastructure
and independent IAM review; G1/O-01/O-04 and all other flags remain closed.

Staging acceptance after reviewed provisioning: verify exact deployed commit
and closed public preview using `node scripts/verify-staging.mjs --expected-sha
<approved-full-sha>`; use approved disposable adult synthetic accounts,
not real learner credentials, in isolated browser contexts. Verify 204
bootstrap and host-only flags without logging values, 401 anonymous, missing
and invalid CSRF, denied credentials, valid login + own profile without bearer
tokens, account isolation, logout and revoked me, separate session remains
active, sibling-domain cookie absence, foreign origins and unsupported routes
fail. Never run the loopback/disposable-database API smoke against shared
staging. Keep public login and production flags off until separate acceptance.
Rollback before mounting: revert candidate; after any approved staging
rollout, restore the previous reviewed ingress config/deploy revision and
disable the staging routes. No credentials, migration, release, or deployment
is included; Jira remains open pending actual evidence.
