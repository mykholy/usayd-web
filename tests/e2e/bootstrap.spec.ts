import { test, expect } from "@playwright/test";
test("unlaunched app renders Arabic on the server and stays non-indexable", async ({ page, request }) => {
  const response = await request.get("/");
  expect(response.ok()).toBeTruthy();
  expect(await response.text()).toContain("أكاديمية أُسَيْد");
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { name: "أكاديمية أُسَيْد" })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
  await expect(page.getByText("التسجيل غير متاح حالياً.")).toBeVisible();
});
test("unknown routes fail with 404", async ({ request }) => {
  expect((await request.get("/not-an-implemented-route")).status()).toBe(404);
});
