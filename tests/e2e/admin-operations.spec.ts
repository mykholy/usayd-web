import { test, expect } from "@playwright/test";
import axe from "axe-core";

const ok = (b: unknown) => ({ status: 200, contentType: "application/json", body: JSON.stringify(b) });

test("admin operations tabs load real data, require audit reason, and pass axe", async ({ page, context, baseURL }) => {
  await context.addCookies([
    { name: "usayd_locale", value: "en", url: baseURL! },
    { name: "usayd_theme", value: "dark", url: baseURL! },
    { name: "XSRF-TOKEN", value: "xsrf-fx", url: baseURL! },
  ]);
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });

  let auditHeader: string | null = null;
  await page.route("**/api/v1/admin/feature-flags", (r) => r.fulfill(ok({ data: [] })));
  await page.route("**/api/v1/queue/metrics", (r) => r.fulfill(ok({ pending_jobs: 0 })));
  await page.route("**/api/v1/admin/users*", (r) => r.fulfill(ok({ data: [{ id: 1, name: "Sara", email: "sara@example.invalid", role: "learner", status: "active" }], meta: { total: 1 } })));
  await page.route("**/api/v1/admin/audit-events*", (r) => r.fulfill(ok({ data: [{ id: 99, action: "admin.program.updated", subject_type: "program", subject_id: "10", purpose: "Launch pilot" }], meta: { total: 1 } })));
  await page.route("**/api/v1/admin/programs**", async (r) => {
    if (r.request().method() === "PUT") {
      auditHeader = await r.request().headerValue("x-audit-reason");
      return r.fulfill(ok({ data: { id: 10, title_en: "Hifz", is_published: true } }));
    }
    return r.fulfill(ok({ data: [{ id: 10, title_en: "Hifz", is_published: false }], meta: { total: 1 } }));
  });

  await page.goto("/admin");
  await expect(page.getByText("sara@example.invalid")).toBeVisible();
  await page.getByRole("tab", { name: "Programs" }).click();
  await expect(page.getByText("Hifz")).toBeVisible();
  await page.getByRole("button", { name: "Publish / Activate" }).click();
  await expect(page.getByText("Enter an audit reason before saving.")).toBeVisible();
  await page.getByLabel("Audit reason (required)").fill("Launch pilot");
  await page.getByRole("button", { name: "Publish / Activate" }).click();
  await expect(page.getByText("Admin update saved.")).toBeVisible();
  expect(auditHeader).toBe("Launch pilot");
  await page.getByRole("tab", { name: "Audit logs" }).click();
  await expect(page.getByText("admin.program.updated")).toBeVisible();

  await page.addScriptTag({ content: axe.source });
  const r = await page.evaluate(async () => (window as unknown as { axe: typeof axe }).axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } }));
  expect(r.violations.map((v) => v.id)).toEqual([]);
});
