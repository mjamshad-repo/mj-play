import { expect, test } from "@playwright/test";

test("home page renders on the web target", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "MJPlayNow" })).toBeVisible();
  await expect(page.getByTestId("build-target")).toHaveText("build target: web");
});
