import { expect, test } from "@playwright/test";

test.describe("home", () => {
  test("leads with the daily puzzle and links into it", async ({ page }) => {
    await page.goto("/");
    const hero = page.getByRole("link", { name: /today's word|today's result/i });
    await expect(hero).toBeVisible();
    await hero.click();
    await expect(page).toHaveURL(/\/daily/);
  });

  test("renders a data-driven quick-play grid", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Quick play" })).toBeVisible();
    // Ludo is a long game and must not appear as a quick round.
    const quick = page.locator("section", { hasText: "Quick play" });
    await expect(quick.getByRole("link", { name: /Ludo/ })).toHaveCount(0);
  });

  test("category rails carry the filter into the games tab", async ({ page }) => {
    await page.goto("/");
    // Scoped to the rail: the game tiles also carry an "Arcade" category badge.
    await page
      .locator("section", { hasText: "Pick your mood" })
      .getByRole("link", { name: /Arcade/ })
      .click();
    await expect(page).toHaveURL(/category=arcade/);
    await expect(page.getByRole("tab", { name: "Arcade" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("games tab filters by category", async ({ page }) => {
    await page.goto("/games");
    await expect(page.getByRole("link", { name: /Ludo/ })).toBeVisible();
    await page.getByRole("tab", { name: "Puzzle" }).click();
    await expect(page.getByRole("link", { name: /Ludo/ })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /2048/ })).toBeVisible();
  });

  test("shows what's new", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "What's new" })).toBeVisible();
  });
});
