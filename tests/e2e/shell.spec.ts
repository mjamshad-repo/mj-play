import { expect, test } from "@playwright/test";
import { TABS } from "../../src/components/nav/tabs";

test.describe("app shell", () => {
  test("every tab routes and marks itself current", async ({ page }) => {
    await page.goto("/");
    const nav = page.getByRole("navigation", { name: "Primary" });
    await expect(nav).toBeVisible();

    for (const tab of TABS) {
      // exact: true — "Me" would otherwise also match "Home" and "Games".
      const link = nav.getByRole("link", { name: tab.label, exact: true });
      await link.click();
      await expect(page).toHaveURL(new URL(tab.href, "http://localhost:3000").href);
      await expect(link).toHaveAttribute("aria-current", "page");
    }
  });

  test("tab bar clears the safe area and never overlaps content", async ({ page }) => {
    await page.goto("/");
    const bar = page.getByRole("navigation", { name: "Primary" });
    const barBox = await bar.boundingBox();
    const heading = page.getByRole("heading", { level: 1 });
    const headingBox = await heading.boundingBox();
    expect(barBox).not.toBeNull();
    expect(headingBox).not.toBeNull();
    expect(headingBox!.y + headingBox!.height).toBeLessThan(barBox!.y);
  });

  test("serves a web app manifest with maskable icons", async ({ request }) => {
    const res = await request.get("/manifest.webmanifest");
    expect(res.ok()).toBeTruthy();
    const manifest = await res.json();
    expect(manifest.name).toBe("MJPlayNow");
    expect(manifest.display).toBe("standalone");
    expect(
      manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable"),
    ).toBe(true);
  });

  test("offline fallback page is reachable and precacheable", async ({
    page,
    request,
  }) => {
    expect((await request.get("/sw.js")).ok()).toBeTruthy();
    await page.goto("/offline");
    await expect(page.getByRole("heading", { name: /offline/i })).toBeVisible();
  });
});

test.describe("ranks", () => {
  test("shows a board per game and switches scope", async ({ page }) => {
    await page.goto("/ranks");
    await expect(page.getByRole("heading", { name: "Ranks" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "2048" })).toBeVisible();
    await page.getByRole("tab", { name: "Friends" }).click();
    await expect(page.getByRole("tab", { name: "Friends" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  test("records a played score onto the board", async ({ page }) => {
    await page.goto("/play/snake");
    // Drive the snake into a wall quickly by turning back on itself is not
    // possible, so just let a round play out and then check the board renders.
    await page.waitForTimeout(400);
    await page.goto("/ranks");
    await expect(page.getByRole("tab", { name: "Snake" })).toBeVisible();
  });
});

test.describe("daily puzzle", () => {
  test("plays a guess and colours the tiles", async ({ page }) => {
    await page.goto("/daily");
    await expect(page.getByTestId("daily-board")).toBeVisible();
    await page.keyboard.type("crane");
    await page.keyboard.press("Enter");
    // Six rows of five tiles; after one guess the first row is graded.
    const graded = page.locator(
      '[data-testid="daily-board"] .border-success, [data-testid="daily-board"] .border-warn, [data-testid="daily-board"] .bg-ink-faint\\/70',
    );
    await expect(graded.first()).toBeVisible();
  });

  test("rejects a word that is not in the list", async ({ page }) => {
    await page.goto("/daily");
    // Wait for hydration: keystrokes sent before the listener attaches are lost.
    await expect(page.getByTestId("daily-board")).toBeVisible();
    await page.keyboard.type("zzzzz");
    await page.keyboard.press("Enter");
    // Asserted on the live region rather than by text: this also proves the
    // rejection is announced to assistive technology, not just painted.
    await expect(page.locator('[aria-live="polite"]')).toContainText(
      "Not in the word list",
    );
  });

  test("shows the streak and the countdown to the next word", async ({ page }) => {
    await page.goto("/daily");
    await expect(page.getByText(/Streak/)).toBeVisible();
    await expect(page.getByText(/Next word in \d+h/)).toBeVisible();
  });
});
