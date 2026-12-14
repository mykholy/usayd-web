# USYD-119 / USYD-T0074: staging release verification

The existing Web CI builds and runs Playwright. Staging deployment is automatic; do not trigger a second deploy as part of verification. This tool is read-only. It does not change deploy configuration or announce production readiness.

- Smoke only: `node scripts/verify-staging.mjs`. Checks the public home, programs directory and three program detail previews, verifies they stay noindex, and validates the closed crawler policy and empty sitemap. It also checks that /login still serves the noindex closed preview with a status notice and no visible input fields; the hidden controls for display preferences are allowed. This is a static GET check, not authenticated browser acceptance. Revise this expectation only with the approved interactive-login rollout. This is not proof of which revision is running.
- Evidence for a versioned release: record successful Web CI for the exact main SHA. Compare that SHA to the immutable revision in the deployment system's completed record. If the deployment system provides a trustworthy `X-Usayd-Revision` header on all six rendered HTML pages, you can also run `node scripts/verify-staging.mjs --expected-sha <full-sha>`. A missing or mismatched header fails strict verification; the script does not configure this header or trust the current `main` ref as evidence of what is served. Keep USYD-119 open until versioned deploy evidence actually exists.
- If smoke fails, capture the failing path and deploy record; use the existing release process for any authorized rollback. No indexable publication, authentication, data change or release-control changes are included here.

Run fixture tests with `node --test tests/unit/verify-staging.test.mjs`.
