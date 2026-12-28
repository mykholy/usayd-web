import test from "node:test";
import assert from "node:assert/strict";
import { isStagingLoginEnabled } from "../../src/lib/publication/staging-auth.ts";

test("isStagingLoginEnabled defaults to false (fail-closed)", () => {
  assert.equal(isStagingLoginEnabled({}, "usaydacademy.com"), false);
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN_ENABLED: "true" }, "usaydacademy.com"), false);
  assert.equal(isStagingLoginEnabled({}, "usayd-web-staging.mavvix.com"), false);
});

test("isStagingLoginEnabled allows staging mode when flag is set on staging or dev host", () => {
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN_ENABLED: "true" }, "usayd-web-staging.mavvix.com"), true);
  assert.equal(isStagingLoginEnabled({ NEXT_PUBLIC_STAGING_LOGIN_ENABLED: "true" }, "localhost:3000"), true);
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN: "true" }, "127.0.0.1:3000"), true);
});

test("isStagingLoginEnabled rejects production domain usaydacademy.com even if env is set", () => {
  assert.equal(isStagingLoginEnabled({ STAGING_LOGIN_ENABLED: "true" }, "usaydacademy.com"), false);
  assert.equal(isStagingLoginEnabled({ NODE_ENV: "production", STAGING_LOGIN_ENABLED: "true" }, "usaydacademy.com"), false);
});
