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
