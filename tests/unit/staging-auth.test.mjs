import test from "node:test";
import assert from "node:assert/strict";
import { isStagingLoginEnabled } from "../../src/lib/publication/staging-auth.ts";

test("isStagingLoginEnabled defaults to false (fail-closed) on production domains and unflagged hosts", () => {
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN_ENABLED: "true" }, "usaydacademy.com"), false);
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN_ENABLED: "true" }, "USAYDACADEMY.COM"), false);
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN_ENABLED: "true" }, "evil.com"), false);
  assert.equal(isStagingLoginEnabled({}, "localhost"), false);
  assert.equal(isStagingLoginEnabled({}, "usayd-web-staging.mavvix.com"), false);
});

test("isStagingLoginEnabled allows staging login only on allowed staging/dev hosts when STAGING_LOGIN_ENABLED is true", () => {
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN_ENABLED: "true" }, "localhost"), true);
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN_ENABLED: "true" }, "LOCALHOST:3000"), true);
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN_ENABLED: "true" }, "127.0.0.1:3000"), true);
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN_ENABLED: "true" }, "usayd-web-staging.mavvix.com"), true);
});

test("isStagingLoginEnabled rejects legacy env aliases (NEXT_PUBLIC_*, STAGING_LOGIN)", () => {
  assert.equal(isStagingLoginEnabled({ NEXT_PUBLIC_STAGING_LOGIN_ENABLED: "true" }, "usayd-web-staging.mavvix.com"), false);
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN: "true" }, "usayd-web-staging.mavvix.com"), false);
});
