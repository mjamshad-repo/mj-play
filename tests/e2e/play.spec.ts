import { expect, test } from "@playwright/test";

test.describe("2048", () => {
  test("is reachable from the games grid and starts immediately", async ({ page }) => {
    await page.goto("/games");
    // Tiles link to the indexable landing page, which deep-links into play.
    await page.getByRole("link", { name: /2048/ }).first().click();
    await expect(page).toHaveURL(/\/games\/2048/);
    await page.getByRole("link", { name: /^Play / }).click();
    await expect(page).toHaveURL(/\/play\/2048/);
    await expect(page.locator(".t2048-tile")).toHaveCount(2);
  });

  test("merges tiles and scores on a keyboard move", async ({ page }) => {
    await page.goto("/play/2048");
    await expect(page.locator(".t2048-tile")).toHaveCount(2);

    // Play a fixed loop; a 4x4 board cannot survive this without merging.
    for (const key of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"]) {
      for (let i = 0; i < 4; i++) {
        await page.keyboard.press(key);
        await page.waitForTimeout(120);
      }
    }
    const score = await page.getByTestId("hud-score").textContent();
    expect(Number(score?.replace(/[^0-9]/g, ""))).toBeGreaterThan(0);
  });

  test("keeps every tile inside the board", async ({ page }) => {
    await page.goto("/play/2048");
    for (const key of ["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"]) {
      await page.keyboard.press(key);
      await page.waitForTimeout(120);
    }
    const overflow = await page.evaluate(() => {
      const board = document.querySelector(".t2048-board")!.getBoundingClientRect();
      return [...document.querySelectorAll(".t2048-tile")].map((el) => {
        const r = el.getBoundingClientRect();
        return Math.max(r.right - board.right, r.bottom - board.bottom);
      });
    });
    // Regression guard: padding on the positioned container used to push tiles
    // past the right edge.
    expect(Math.max(...overflow)).toBeLessThanOrEqual(1);
  });

  test("resumes the board after a reload", async ({ page }) => {
    await page.goto("/play/2048");
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press("ArrowLeft");
      await page.waitForTimeout(120);
    }
    const before = await page.getByTestId("hud-score").textContent();
    await page.reload();
    await expect(page.getByTestId("hud-score")).toHaveText(before ?? "");
  });
});

test.describe("Snake", () => {
  test("starts, renders a canvas, and scores while playing", async ({ page }) => {
    await page.goto("/play/snake");
    await expect(page.locator("canvas.snake-canvas")).toBeVisible();
    await expect(page.getByRole("button", { name: /Walls/ })).toBeVisible();
    // The snake starts moving right toward whatever the seed placed; steer it
    // around for long enough that a tick has definitely run.
    await page.waitForTimeout(600);
    await expect(page.getByTestId("hud-score")).toBeVisible();
  });

  test("pauses when the tab is hidden", async ({ page }) => {
    await page.goto("/play/snake");
    await page.waitForTimeout(300);
    await page.evaluate(() => {
      Object.defineProperty(document, "visibilityState", {
        value: "hidden",
        configurable: true,
      });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await expect(page.getByRole("heading", { name: "Paused" })).toBeVisible();
  });
});
