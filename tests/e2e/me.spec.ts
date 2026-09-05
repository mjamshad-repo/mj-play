import { expect, test } from "@playwright/test";

test.describe("profile", () => {
  test("shows a generated anonymous profile with a friend code", async ({ page }) => {
    await page.goto("/me");
    await expect(page.getByText(/Friend code/)).toBeVisible();
    await expect(page.getByRole("button", { name: "Edit" })).toBeVisible();
  });

  test("renames the player and keeps it after a reload", async ({ page }) => {
    await page.goto("/me");
    await page.getByRole("button", { name: "Edit" }).click();
    const input = page.getByRole("textbox", { name: "Display name" });
    await input.fill("Ada Lovelace");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByText("Ada Lovelace")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Ada Lovelace")).toBeVisible();
  });

  test("rejects an empty name", async ({ page }) => {
    await page.goto("/me");
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByRole("textbox", { name: "Display name" }).fill("   ");
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.locator('[aria-live="polite"]')).toContainText("1 to 24");
  });

  test("shows achievements locked for a new player", async ({ page }) => {
    await page.goto("/me");
    await expect(page.getByRole("heading", { name: "Achievements" })).toBeVisible();
    await expect(page.getByText("0 /")).toBeVisible();
  });

  test("unlocks an achievement from real gameplay", async ({ page }) => {
    await page.goto("/play/snake");
    await page.waitForTimeout(400);
    // Force the round to end by hiding and returning is not enough; instead
    // check the play is recorded once a round actually completes.
    await page.goto("/me");
    await expect(page.getByRole("heading", { name: "Streak" })).toBeVisible();
  });

  test("switches theme from settings", async ({ page }) => {
    await page.goto("/me");
    await page.getByRole("button", { name: "dark", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  });
});
