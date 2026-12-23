import { test, expect, type Page } from "@playwright/test";
const errorsByPage = new WeakMap<Page, string[]>();
test.beforeEach(async ({ page }) => {
  const errors: string[] = [];
  errorsByPage.set(page, errors);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
});
test.afterEach(async ({ page }) => {
  expect(errorsByPage.get(page)).toEqual([]);
});
async function enter(page: Page, role = "Student") {
  await page.goto("/login");
  await page.getByRole("button", { name: role, exact: true }).click();
  await page.getByRole("button", { name: "Explore Preview", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: /Welcome back/ }),
  ).toBeVisible();
}
for (const role of ["Student", "Faculty", "Administrator", "Department lead"]) {
  test(`${role}: all portal routes, refresh, role access and zero backend requests`, async ({
    page,
  }) => {
    const errors: string[] = [],
      requests: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("request", (r) => {
      if (new URL(r.url()).pathname.startsWith("/api/")) requests.push(r.url());
    });
    await enter(page, role);
    for (const route of [
      "attendance",
      "timetable",
      "notices",
      "resources",
      "opportunities",
      "hub",
      "ai-assistant",
      "profile",
    ]) {
      await page.goto(`/${route}`);
      await expect(page.locator("#main-content h1")).toBeVisible();
      await expect(page.locator(".center-state")).toHaveCount(0);
      await expect(page.getByText(/Unable to load|could not load/)).toHaveCount(
        0,
      );
      if (route === "notices")
        await expect(
          page.getByRole("button", { name: "Publish", exact: true }),
        ).toHaveCount(role === "Student" ? 0 : 1);
    }
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "My profile", exact: true }),
    ).toBeVisible();
    expect(errors).toEqual([]);
    expect(requests).toEqual([]);
  });
}
test("student tasks, applications, saved state and profile persist", async ({
  page,
}) => {
  await enter(page);
  await page
    .getByLabel("New personal task")
    .fill("Finish campus demo validation");
  await page.getByLabel("Add task", { exact: true }).click();
  await page.reload();
  await expect(page.getByText("Finish campus demo validation")).toBeVisible();
  await page.goto("/opportunities");
  await page
    .getByRole("button", { name: "Try application", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Save opportunity", exact: true })
    .first()
    .click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Application saved" }),
  ).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: "Saved · Remove" }),
  ).toHaveCount(1);
  await page.goto("/profile");
  await page.getByRole("button", { name: "Edit profile", exact: true }).click();
  await page
    .getByRole("textbox", { name: /Full name/ })
    .fill("Aarav Test Sharma");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await page.reload();
  await expect(
    page.getByText("Aarav Test Sharma", { exact: true }).last(),
  ).toBeVisible();
});
test("staff publishes, edits and deletes; filters and validation work", async ({
  page,
}) => {
  await enter(page, "Faculty");
  await page.goto("/notices");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByText("Complete all required fields before publishing."),
  ).toBeVisible();
  await page.getByLabel("Title", { exact: true }).fill("Demo review workshop");
  await page
    .getByLabel("Content", { exact: true })
    .fill("Join the testing workshop in Room 201.");
  await page.getByRole("button", { name: "Publish", exact: true }).click();
  await expect(
    page.getByText("Demo review workshop", { exact: true }),
  ).toBeVisible();
  await page.getByPlaceholder("Search notices…").fill("Demo review workshop");
  await expect(
    page.getByRole("button", { name: "Edit", exact: true }),
  ).toHaveCount(1);
  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page
    .getByRole("dialog")
    .getByRole("textbox", { name: /Title/ })
    .fill("Updated demo workshop");
  await page.getByRole("button", { name: "Save changes" }).click();
  await page.getByPlaceholder("Search notices…").fill("Updated demo workshop");
  await expect(
    page.getByText("Updated demo workshop", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete publication", exact: true })
    .click();
  await expect(
    page.getByText("No notices match your search or filter."),
  ).toBeVisible();
});
test("community event registration and discussions persist", async ({
  page,
}) => {
  await enter(page);
  await page.goto("/hub");
  await page
    .getByRole("button", { name: "RSVP", exact: true })
    .first()
    .click();
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Registered · Cancel RSVP" }),
  ).toHaveCount(1);
  await page.getByRole("tab", { name: /Community/ }).click();
  await page.getByLabel("Subject", { exact: true }).fill("Database Systems");
  await page
    .getByLabel("Discussion title")
    .fill("How does normalization help?");
  await page
    .getByLabel("Your doubt or solution")
    .fill("It reduces update anomalies and duplication.");
  await page.getByRole("button", { name: "Post", exact: true }).click();
  await expect(
    page.getByText("It reduces update anomalies and duplication."),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Join discussion", exact: true })
    .first()
    .click();
  await page
    .getByRole("textbox", { name: /Your reply/ })
    .fill("Try a 3NF example with students and courses.");
  await page.getByRole("button", { name: "Post reply" }).click();
  await page.reload();
  await page.getByRole("tab", { name: /Community/ }).click();
  await page
    .getByRole("button", { name: /Join discussion · 1 new replies/ })
    .click();
  await expect(
    page.getByText("Try a 3NF example with students and courses."),
  ).toBeVisible();
});
for (const viewport of [
  { width: 1440, height: 1000 },
  { width: 768, height: 1024 },
  { width: 390, height: 844 },
]) {
  test(`responsive layout ${viewport.width}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await enter(page);
    for (const route of [
      "dashboard",
      "attendance",
      "timetable",
      "notices",
      "resources",
      "opportunities",
      "hub",
      "ai-assistant",
      "profile",
    ]) {
      await page.goto(`/${route}`);
      await expect(page.locator("#main-content h1")).toBeVisible();
      await expect(page.locator(".center-state")).toHaveCount(0);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        `No page overflow at ${route}`,
      ).toBeTruthy();
    }
    await page.goto("/dashboard");
    await expect(
      page.getByRole("heading", { name: /Welcome back/ }),
    ).toBeVisible();
    await page.screenshot({
      path: `test-results/overview-${viewport.width}.png`,
      fullPage: true,
    });
    if (viewport.width <= 900) {
      await page.getByRole("button", { name: "Open navigation" }).click();
      await page.getByRole("link", { name: "Attendance", exact: true }).click();
      await expect(page).toHaveURL(/attendance/);
    }
  });
}
test("invalid login, registration, role switching and sign out", async ({
  page,
}) => {
  await page.goto("/login");
  await page
    .getByRole("textbox", { name: /Email address/ })
    .fill("invalid@example.edu");
  await page.getByLabel(/Password/).fill("wrong-password");
  await page.getByRole("button", { name: "Sign in to workspace" }).click();
  await expect(page.getByText("Email or password is incorrect.")).toBeVisible();
  await page
    .getByRole("button", { name: "Create preview profile", exact: true })
    .click();
  await page.getByRole("textbox", { name: /Full name/ }).fill("Demo Visitor");
  await page
    .getByRole("textbox", { name: /Email address/ })
    .fill(`visitor${Date.now()}@example.edu`);
  await page.getByLabel(/Password/).fill("Visitor123!");
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: /Welcome back, Demo/ }),
  ).toBeVisible();
  await page.getByLabel("Preview role", { exact: true }).selectOption("ADMIN");
  await expect(
    page.locator(".sidebar-user").getByText("Priya Desai"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("button", { name: "Explore Preview", exact: true }),
  ).toBeVisible();
});
test("corrupt stored profile does not crash the application", async ({
  page,
}) => {
  await page.goto("/login");
  await page.evaluate(() =>
    localStorage.setItem("campusconnect_user", "not-json"),
  );
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Explore Preview", exact: true }),
  ).toBeVisible();
});
test("faculty marks and bulk updates attendance without duplicates", async ({
  page,
}) => {
  await enter(page, "Faculty");
  await page.goto("/attendance");
  await page.getByRole("combobox", { name: "Student", exact: true }).click();
  await page.getByRole("option", { name: "Saad Shaikh", exact: true }).click();
  await page.getByRole("combobox", { name: "Subject", exact: true }).click();
  await page
    .getByRole("option", { name: "Data Structures", exact: true })
    .click();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByText("Attendance marked successfully.")).toBeVisible();
  await page.getByRole("tab", { name: "Bulk sheet" }).click();
  await page.getByRole("combobox", { name: "Subject", exact: true }).click();
  await page
    .getByRole("option", { name: "Database Systems", exact: true })
    .click();
  await page.getByRole("button", { name: /Submit All/ }).click();
  await expect(
    page.getByText(/Bulk attendance recorded successfully/),
  ).toBeVisible();
  const before = await page.evaluate(
    () =>
      JSON.parse(localStorage.getItem("campusconnect_demo_v2")!).attendance
        .length,
  );
  await page.getByRole("button", { name: /Submit All/ }).click();
  await expect(
    page.getByText(/Bulk attendance recorded successfully/),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem("campusconnect_demo_v2")!).attendance
          .length,
    ),
  ).toBe(before);
});
test("study companion identifies simulated responses and keeps history", async ({
  page,
}) => {
  await enter(page);
  await page.goto("/ai-assistant");
  await page
    .getByLabel("Prompt", { exact: true })
    .fill("How is my attendance?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(
    page.getByText(/Preview experience · Simulated responses/),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText(/Preview experience · Simulated responses/),
  ).toBeVisible();
});
