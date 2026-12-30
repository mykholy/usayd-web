import { test, expect } from "@playwright/test";
import axe from "axe-core";

test.describe("Track C: Public Original HTML Pages (Pricing, How It Works, FAQ)", () => {
  test("Pricing page loads and passes axe accessibility", async ({ page }) => {
    await page.goto("/pricing");
    await expect(page.locator("h1")).toBeVisible();
    
    await page.addScriptTag({ content: axe.source });
    const result = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(result.violations).toEqual([]);
  });

  test("How It Works page loads and passes axe accessibility", async ({ page }) => {
    await page.goto("/how-it-works");
    await expect(page.locator("h1")).toBeVisible();

    await page.addScriptTag({ content: axe.source });
    const result = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(result.violations).toEqual([]);
  });

  test("FAQ page loads and passes axe accessibility", async ({ page }) => {
    await page.goto("/faq");
    await expect(page.locator("h1")).toBeVisible();

    await page.addScriptTag({ content: axe.source });
    const result = await page.evaluate(async () => await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run());
    expect(result.violations).toEqual([]);
  });
});
