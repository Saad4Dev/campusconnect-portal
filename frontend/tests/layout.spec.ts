import { test, expect, type Page } from "@playwright/test";
const routes = [
  "dashboard",
  "attendance",
  "timetable",
  "notices",
  "resources",
  "opportunities",
  "hub",
  "ai-assistant",
  "profile",
];
async function enter(page: Page) {
  await page.goto("/login");
  await page.getByRole("button", { name: "Faculty", exact: true }).click();
  await page
    .getByRole("button", { name: "Explore Preview", exact: true })
    .click();
  await expect(page.locator("#main-content h1")).toBeVisible();
}
for (const theme of ["dark", "light"])
  for (const viewport of [
    { width: 375, height: 812 },
    { width: 768, height: 1024 },
    { width: 1366, height: 768 },
    { width: 1920, height: 1080 },
  ])
    test(`${theme} layout geometry at ${viewport.width}`, async ({ page }) => {
      test.setTimeout(120000);
      await page.setViewportSize(viewport);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await enter(page);
      {
        await page.evaluate(
          (theme) =>
            localStorage.setItem("campusconnect_theme", JSON.stringify(theme)),
          theme,
        );
      }
      for (const route of routes) {
        await page.goto("/" + route);
        await expect(page.locator("#main-content h1")).toBeVisible();
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          route,
        ).toBeTruthy();
        if (viewport.width > 900) {
          const profile = await page.locator(".sidebar-user").boundingBox();
          expect(profile).toBeTruthy();
          expect(profile!.y).toBeGreaterThanOrEqual(0);
          expect(profile!.y + profile!.height).toBeLessThanOrEqual(
            viewport.height + 1,
          );
        }
        if (route === "attendance") {
          await expect(
            page.locator(".subject-attendance-label strong"),
          ).toHaveText([
            "Data Structures",
            "Database Systems",
            "Computer Networks",
            "Software Engineering",
            "Applied Mathematics",
          ]);
          await expect(
            page
              .locator(".subject-attendance-label")
              .filter({ hasText: "Database Systems" }),
          ).toContainText("100%");
          expect(
            await page
              .locator(".subject-attendance-label")
              .evaluateAll((rows) =>
                rows.every((row) => {
                  const p = row.getBoundingClientRect();
                  return [...row.children].every((e) => {
                    const c = e.getBoundingClientRect();
                    return (
                      c.left >= p.left &&
                      c.right <= p.right + 1 &&
                      c.top >= p.top &&
                      c.bottom <= p.bottom + 1
                    );
                  });
                }),
              ),
          ).toBeTruthy();
        }
        if (route === "timetable") {
          const main = await page.locator("#main-content").boundingBox(),
            schedule = await page.locator(".timetable-day").boundingBox();
          if (schedule)
            expect(schedule.width).toBeGreaterThan(main!.width * 0.8);
        }
        await page.screenshot({
          path: `test-results/layout-${theme}-${viewport.width}-${route}.png`,
          fullPage: true,
        });
      }
    });
test("timetable expands daily, weekly and empty views", async ({ page }) => {
  await enter(page);
  await page.goto("/timetable");
  await page.getByRole("combobox", { name: "Filter" }).click();
  await page.getByRole("option", { name: "Full week", exact: true }).click();
  await expect(page.locator(".timetable-day")).toHaveCount(5);
  await page.getByRole("combobox", { name: "Filter" }).click();
  await page.getByRole("option", { name: "Sunday", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "No classes scheduled" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "View full week" }).click();
  await expect(page.locator(".timetable-day")).toHaveCount(5);
});
test("sidebar keeps full profile visible at short laptop heights", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 600 });
  await enter(page);
  const profile = await page.locator(".sidebar-user").boundingBox();
  expect(profile!.y + profile!.height).toBeLessThanOrEqual(600);
  await expect(
    page.locator(".sidebar-user").getByText("Dr. Meera Iyer", { exact: true }),
  ).toBeVisible();
  await page
    .locator('nav[aria-label="Main navigation"]')
    .evaluate((e) => (e.scrollTop = e.scrollHeight));
  await expect(
    page.getByRole("link", { name: "My profile", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Sign out", exact: true }),
  ).toBeVisible();
});
