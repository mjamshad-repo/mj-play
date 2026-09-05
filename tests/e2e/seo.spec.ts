import { expect, test } from "@playwright/test";

const GAMES = ["2048", "snake", "flappy", "ludo"];

test.describe("content pages", () => {
  for (const path of ["/about", "/contact", "/privacy", "/terms"]) {
    test(`${path} renders with a heading and footer links`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.getByRole("link", { name: "Privacy" })).toBeVisible();
    });
  }
});

test.describe("SEO", () => {
  for (const gameId of GAMES) {
    test(`${gameId} has an indexable landing page that deep-links into play`, async ({
      page,
    }) => {
      await page.goto(`/games/${gameId}`);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

      const jsonLd = await page
        .locator('script[type="application/ld+json"]')
        .textContent();
      const parsed = JSON.parse(jsonLd ?? "{}");
      expect(parsed["@type"]).toBe("VideoGame");
      expect(parsed.name.length).toBeGreaterThan(0);

      await page.getByRole("link", { name: /^Play / }).click();
      await expect(page).toHaveURL(new RegExp(`/play/${gameId}`));
    });
  }

  test("landing pages carry a canonical and an OG image", async ({ page }) => {
    await page.goto("/games/snake");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      /\/games\/snake/,
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveCount(1);
  });

  test("sitemap lists every game landing page", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.ok()).toBeTruthy();
    const xml = await res.text();
    for (const gameId of GAMES) {
      expect(xml).toContain(`/games/${gameId}`);
    }
  });

  test("robots keeps the app surfaces out of search", async ({ request }) => {
    const res = await request.get("/robots.txt");
    const text = await res.text();
    expect(text).toContain("Disallow: /play/");
    expect(text).toContain("Disallow: /me");
    expect(text).toContain("Sitemap:");
  });
});
