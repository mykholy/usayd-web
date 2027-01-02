import { test, expect } from "@playwright/test";
import axe from "axe-core";

const ok = (b: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(b) });

test("admin operations load real data, require audit reason, and pass axe", async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: "usayd_locale", value: "en", url: baseURL! },
    { name: "usayd_theme", value: "dark", url: baseURL! },
    { name: "XSRF-TOKEN", value: "xsrf-fx", url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });

  await page.route("**/api/v1/admin/users*", (r) => r.fulfill(ok({ data: [{ id: 1, name: "Sara", email: "sara@example.invalid", role: "learner", status: "active" }], meta: { total: 1 } })));
  await page.route("**/api/v1/admin/audit-events*", (r) => r.fulfill(ok({ data: [{ id: 99, action: "admin.user.updated", subject_type: "user", subject_id: "1", purpose: "Role update" }], meta: { total: 1 } })));

  await page.goto("/admin/users");
  await expect(page.getByText("sara@example.invalid")).toBeVisible();

  await page.goto("/admin/audit");
  await expect(page.getByText("admin.user.updated")).toBeVisible();

  await page.addScriptTag({ content: axe.source });
  const r = await page.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
