import test from "node:test";
import assert from "node:assert/strict";
import { publicationRobots, publicationSitemap, prelaunchMetadata, publicCanonicalCandidate } from "../../src/lib/publication/seo.ts";
import { privacyAnalytics } from "../../src/lib/analytics/privacy-analytics.ts";

test("publicationRobots disallows all crawlers on closed publication", () => {
  const robots = publicationRobots();
  assert.deepEqual(robots, { rules: { userAgent: "*", disallow: "/" } });
});

test("publicationSitemap returns empty array on closed publication", () => {
  const sitemap = publicationSitemap();
  assert.deepEqual(sitemap, []);
});

test("prelaunchMetadata enforces strict noindex and nofollow", () => {
  for (const locale of ["ar", "en"]) {
    const meta = prelaunchMetadata(locale);
    assert.equal(meta.robots.index, false);
    assert.equal(meta.robots.follow, false);
    assert.equal(meta.robots.nocache, true);
    assert.deepEqual(meta.robots.googleBot, { index: false, follow: false });
  }
});

test("publicCanonicalCandidate validates approved public paths", () => {
  assert.equal(publicCanonicalCandidate("/"), "https://usaydacademy.com/");
  assert.equal(publicCanonicalCandidate("/programs"), "https://usaydacademy.com/programs");
  assert.equal(publicCanonicalCandidate("/programs/quran-memorization"), "https://usaydacademy.com/programs/quran-memorization");
  assert.throws(() => publicCanonicalCandidate("/admin"), /Unapproved/);
  assert.throws(() => publicCanonicalCandidate("/learner"), /Unapproved/);
});

test("privacyAnalytics tracks events and forbids PII", () => {
  privacyAnalytics.clear();
  privacyAnalytics.track("seo_visit", { path: "/", locale: "en" });
  assert.equal(privacyAnalytics.getEvents().length, 1);
  assert.equal(privacyAnalytics.getEvents()[0].name, "seo_visit");
  assert.throws(() => privacyAnalytics.track("bad", { email: "test@example.com" }), /PII/);
  privacyAnalytics.clear();
});
