import { expect, test } from "@playwright/test";

test("home page renders the shell", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "MJPlayNow", level: 1 })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Primary" })).toBeVisible();
});
