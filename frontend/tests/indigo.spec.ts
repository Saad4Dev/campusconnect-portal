import { test, expect } from "@playwright/test";
test("Satoshi, Modern Indigo, accessible calendar interaction and image assets", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("button", { name: "Explore Preview", exact: true })
    .click();
  await expect(page.locator("h1")).toContainText("Saad");
  await page.evaluate(() => document.fonts.ready);
  expect(
    await page.locator("h1").evaluate((e) => getComputedStyle(e).fontFamily),
  ).toContain("Satoshi");
  expect(await page.locator("html").getAttribute("data-theme")).toBe("light");
  expect(
    await page
      .locator("body")
      .evaluate((e) => getComputedStyle(e).backgroundColor),
  ).toBe("rgb(246, 247, 252)");
  await expect(page.locator(".campus-hero-image img")).toBeVisible();
  expect(
    await page
      .locator(".campus-hero-image img")
      .evaluate((e) => (e as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0);
  await page.goto("/timetable");
  const monday = page.getByRole("button", { name: /^Monday.*classes$/ });
  await monday.click();
  await expect(monday).toHaveAttribute("aria-pressed", "true");
  await expect(page.locator(".timetable-day h2")).toHaveText("Monday");
  await page.getByRole("button", { name: "Full week", exact: true }).click();
  await expect(page.locator(".timetable-day")).toHaveCount(5);
  await page.goto("/attendance");
  await expect(
    page.getByRole("img", { name: "Overall attendance: 87%", exact: true }),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".ring-value")).toHaveCSS("animation-name", "none");
});

for (const width of [390, 1440]) {
  test(`calendar boundaries and keyboard search at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.clock.setFixedTime(new Date("2026-12-31T12:00:00"));
    await page.goto("/login");
    await page.getByRole("button", { name: "Explore Preview", exact: true }).click();
    await page.goto("/timetable");
    await expect(page.locator(".week-range")).toHaveText("28 Dec 2026 – 3 Jan 2027");
    const today = page.locator('.week-days [aria-current="date"]');
    await expect(today).toHaveAttribute("aria-pressed", "true");
    expect(await today.evaluate((button) => {
      const tile = button.getBoundingClientRect();
      const caption = button.querySelector("small")!.getBoundingClientRect();
      return caption.top >= tile.top && caption.bottom <= tile.bottom;
    })).toBeTruthy();
    await page.getByRole("button", { name: "Next calendar week" }).click();
    await expect(page.locator(".week-range")).toHaveText("4 Jan 2027 – 10 Jan 2027");
    await expect(page.locator('.week-days [aria-current="date"]')).toHaveCount(0);
    await expect(page.locator('.week-days [aria-pressed="true"]')).toHaveCount(0);
    await page.getByRole("button", { name: "Today", exact: true }).click();
    await expect(today).toHaveAttribute("aria-pressed", "true");
    const input = width < 900
      ? page.getByRole("textbox", { name: "Search navigation", exact: true })
      : page.getByRole("textbox", { name: "Search campus pages", exact: true });
    if (width < 900) await page.getByRole("button", { name: "Open campus search" }).click();
    await input.fill("  resources  ");
    await input.press("Enter");
    await expect(page).toHaveURL(/\/resources$/);
    await expect(page.locator("#main-content h1")).toBeVisible();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBeTruthy();
    await page.screenshot({ path: `test-results/final-calendar-search-${width}.png`, fullPage: true });
  });
}
