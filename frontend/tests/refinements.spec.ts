import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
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
async function enter(page: Page, role = "Student") {
  await page.goto("/login");
  await page.getByRole("button", { name: role, exact: true }).click();
  await page
    .getByRole("button", { name: "Explore Preview", exact: true })
    .click();
  await expect(page.locator("#main-content h1")).toBeVisible();
}
for (const theme of ["dark", "light"])
  test(`${theme} theme: accessible campus pages`, async ({ page }) => {
    test.setTimeout(120000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await enter(page);
    await page.evaluate(
      (theme) =>
        localStorage.setItem("campusconnect_theme", JSON.stringify(theme)),
      theme,
    );
    for (const route of routes) {
      await page.goto("/" + route);
      await expect(page.locator("#main-content h1")).toBeVisible();
      // Scan the settled interface, after its brief entrance transitions.
      await page.emulateMedia({ reducedMotion: "reduce" });
      const result = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(
        result.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => ({
            target: n.target,
            summary: n.failureSummary,
          })),
        })),
        route,
      ).toEqual([]);
    }
  });
test("staff attendance is paginated, searchable and filtered", async ({
  page,
}) => {
  await enter(page, "Faculty");
  await page.goto("/attendance");
  await expect(page.getByText(/180 matching records/)).toBeVisible();
  await expect(page.locator(".status-pill")).toHaveCount(5);
  await page.getByRole("button", { name: "Go to next page" }).click();
  await expect(page.getByText(/Page 2 of/)).toBeVisible();
  await page
    .getByRole("textbox", { name: "Search attendance" })
    .fill("Saad Shaikh");
  await expect(page.getByText(/30 matching records/)).toBeVisible();
  await page.getByRole("combobox", { name: "Attendance status" }).click();
  await page.getByRole("option", { name: "Absent", exact: true }).click();
  await expect(page.getByText(/4 matching records/)).toBeVisible();
  await expect(page.locator(".status-pill")).toHaveCount(4);
  await page
    .getByRole("textbox", { name: "Search attendance" })
    .fill("No such student");
  await expect(page.getByText(/No attendance records match/)).toBeVisible();
});
test("profile menu, chart keyboard details and theme persistence", async ({
  page,
}) => {
  await enter(page);
  await page.evaluate(() =>
    localStorage.setItem("campusconnect_theme", JSON.stringify("dark")),
  );
  await page.reload();
  await page.keyboard.press("Tab");
  await page
    .getByRole("img", { name: "Data Structures, 83% attendance" })
    .focus();
  await expect(page.getByRole("tooltip")).toContainText(
    "5 attended of 6 classes",
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "Switch to light theme" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.getByRole("button", { name: "Open profile menu" }).click();
  await page.getByRole("menuitem", { name: "My profile" }).click();
  await expect(
    page.getByRole("heading", { name: "My profile", exact: true }),
  ).toBeVisible();
});
test("mobile navigation traps focus, closes with Escape and returns focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await enter(page);
  await page.getByRole("button", { name: "Open navigation" }).click();
  await expect(
    page.getByRole("link", { name: "Attendance", exact: true }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("button", { name: "Open navigation" }),
  ).toBeFocused();
  await page.getByRole("button", { name: "Open campus search" }).click();
  await page
    .getByRole("textbox", { name: "Search navigation" })
    .fill("unmatched");
  await expect(
    page.getByRole("link", { name: "Resource library", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Search navigation" })
    .fill("resource");
  await page
    .getByRole("link", { name: "Resource library", exact: true })
    .click();
  await expect(page).toHaveURL(/resources/);
});
for (const width of [320, 375, 768, 1280, 1920])
  test(`refined layouts at ${width}px with reduced motion`, async ({
    page,
  }) => {
    test.setTimeout(90000);
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await enter(page, "Administrator");
    for (const route of routes) {
      await page.goto("/" + route);
      await expect(page.locator("#main-content h1")).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        route,
      ).toBeTruthy();
      await page.screenshot({
        path: `test-results/audit-${width}-${route}.png`,
        fullPage: true,
      });
    }
  });
test("direct campus link resumes after demo authentication", async ({
  page,
}) => {
  await page.goto("/resources");
  await page
    .getByRole("button", { name: "Explore Preview", exact: true })
    .click();
  await expect(page).toHaveURL(/resources/);
  await expect(page.locator("#main-content h1")).toHaveText("Resource center");
});
for (const mode of ["dark", "light"])
  test(`${mode} staff forms and bulk sheet accessibility`, async ({ page }) => {
    test.setTimeout(90000);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await enter(page, "Faculty");
    await page.evaluate(
      (mode) =>
        localStorage.setItem("campusconnect_theme", JSON.stringify(mode)),
      mode,
    );
    for (const route of [
      "notices",
      "resources",
      "opportunities",
      "attendance",
    ]) {
      await page.goto("/" + route);
      await expect(page.locator("#main-content h1")).toBeVisible();
      if (route === "attendance")
        await page.getByRole("tab", { name: "Bulk sheet" }).click();
      const r = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(
        r.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => ({
            target: n.target,
            summary: n.failureSummary,
          })),
        })),
        route,
      ).toEqual([]);
    }
  });
test("staff resources and opportunities publish, persist and delete", async ({
  page,
}) => {
  await enter(page, "Administrator");
  await page.goto("/resources");
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Portfolio review guide");
  await page
    .getByRole("textbox", { name: "Subject", exact: true })
    .fill("Software Engineering");
  await page
    .getByRole("textbox", { name: "Resource URL", exact: true })
    .fill("/study-guide.html");
  await page
    .getByRole("textbox", { name: "Description", exact: true })
    .fill("A practical review checklist for student portfolios.");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByText("Resource published successfully."),
  ).toBeVisible();
  await page.reload();
  await page
    .getByPlaceholder("Search by title or description…")
    .fill("Portfolio review guide");
  await expect(
    page.getByRole("button", { name: "Delete", exact: true }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete publication", exact: true })
    .click();
  await expect(
    page.getByText("No resources match your search or filters."),
  ).toBeVisible();
  await page.goto("/opportunities");
  await page
    .getByRole("textbox", { name: "Title", exact: true })
    .fill("Campus Quality Intern");
  await page
    .getByRole("textbox", { name: "Company", exact: true })
    .fill("Northbridge Labs");
  await page
    .getByRole("textbox", { name: "Location", exact: true })
    .fill("Remote");
  await page.getByLabel("Deadline", { exact: true }).fill("2027-01-15");
  await page
    .getByRole("textbox", { name: "Description", exact: true })
    .fill("Help a campus product team improve quality and accessibility.");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByText("Opportunity posted successfully."),
  ).toBeVisible();
  await page.reload();
  await page
    .getByPlaceholder("Search by title, company, or description…")
    .fill("Campus Quality Intern");
  await expect(
    page.getByRole("button", { name: "Delete", exact: true }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete publication", exact: true })
    .click();
  await expect(
    page.getByText("Campus Quality Intern", { exact: true }),
  ).toHaveCount(0);
});
test("sign-in is accessible in both appearance modes", async ({ page }) => {
  for (const mode of ["dark", "light"]) {
    await page.goto("/login");
    await page.evaluate(
      (mode) =>
        localStorage.setItem("campusconnect_theme", JSON.stringify(mode)),
      mode,
    );
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Explore Preview", exact: true }),
    ).toBeVisible();
    const r = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      r.violations.map((v) => v.id),
      mode,
    ).toEqual([]);
  }
});
