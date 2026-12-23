import { test, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
const fixture = existsSync("../.env.qa.local")
  ? JSON.parse(readFileSync("../.env.qa.local", "utf8"))
  : null;
async function enter(page: Page, index = 2, route = "resources") {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const response = await page.request.post("/api/auth/login", {
    data: {
      email: fixture.accounts[index].email,
      password: fixture.accounts[index].password,
    },
  });
  expect(response.ok()).toBeTruthy();
  const session = await response.json();
  await page.addInitScript((s) => {
    localStorage.setItem("campusconnect_token", s.token);
    localStorage.setItem("campusconnect_user", JSON.stringify(s.user));
    localStorage.setItem("campusconnect_refresh", s.refreshToken);
  }, session);
  await page.goto("/" + route);
  await expect(page.locator("h1")).toBeVisible();
}
test.beforeEach(() =>
  test.skip(!fixture, "Requires isolated reporting stress fixtures"),
);
test("server pagination, cross-page search and complete JSON export", async ({
  page,
}) => {
  test.setTimeout(120000);
  await enter(page);
  await expect(
    page.getByRole("navigation", { name: "Record pagination" }),
  ).toContainText("of 330 records");
  const first = await page
    .locator(".resource-grid article h2")
    .first()
    .innerText();
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(
    page.getByRole("navigation", { name: "Record pagination" }),
  ).toContainText("Page 2 of 17");
  await expect(
    page.locator(".resource-grid article h2").first(),
  ).not.toHaveText(first);
  await page
    .getByRole("textbox", { name: "Search", exact: true })
    .fill("Deep archive marker");
  await expect(
    page.getByRole("navigation", { name: "Record pagination" }),
  ).toContainText("of 1 records");
  await expect(page.locator(".resource-grid article")).toHaveCount(1);
  await page
    .getByRole("textbox", { name: "Search", exact: true })
    .fill("no matching campus record");
  await expect(
    page.getByRole("navigation", { name: "Record pagination" }),
  ).toContainText("0 records");
  await page.getByRole("textbox", { name: "Search", exact: true }).fill("");
  await expect(
    page.getByRole("navigation", { name: "Record pagination" }),
  ).toContainText("of 330 records");
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export all matching JSON", exact: true })
    .click();
  const download = await downloadPromise;
  const data = JSON.parse(readFileSync((await download.path())!, "utf8"));
  expect(data).toHaveLength(330);
  expect(new Set(data.map((r: { id: number }) => r.id)).size).toBe(330);
  for (const width of [390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBeTruthy();
    await page.screenshot({
      path: `test-results/report-resources-${width}.png`,
    });
  }
});
test("full attendance report, date/status filters and complete safe CSV download", async ({
  page,
}) => {
  test.setTimeout(120000);
  await enter(page, 2, "attendance");
  await expect(page.getByText(/6,107 classes.*16% overall/)).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Record pagination" }),
  ).toContainText("of 6,107 records");
  await page
    .getByRole("combobox", { name: "Report status", exact: true })
    .click();
  await page.getByRole("option", { name: "ABSENT", exact: true }).click();
  await expect(page.getByText(/5,107 classes.*0% overall/)).toBeVisible();
  await page
    .getByRole("combobox", { name: "Report status", exact: true })
    .click();
  await page.getByRole("option", { name: "All statuses", exact: true }).click();
  const date = (i: number) =>
    new Date(Date.now() - i * 86400000).toISOString().slice(0, 10);
  await page.locator("input[type=date]").nth(0).fill(date(99));
  await page.locator("input[type=date]").nth(1).fill(date(0));
  await expect(page.getByText(/100 classes.*100% overall/)).toBeVisible();
  await page.locator("input[type=date]").nth(0).fill("");
  await page.locator("input[type=date]").nth(1).fill("");
  await expect(page.getByText(/6,107 classes.*16% overall/)).toBeVisible();
  const summaryPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download summary CSV", exact: true })
    .click();
  const summary = await summaryPromise;
  expect(readFileSync((await summary.path())!, "utf8")).toContain(
    '"Overall","6107","1000","16"',
  );
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export all matching CSV", exact: true })
    .click();
  const download = await downloadPromise;
  const text = readFileSync((await download.path())!, "utf8");
  const lines = text.trim().split(/\r?\n/);
  expect(lines).toHaveLength(6108);
  expect(new Set(lines.slice(1).map((r) => r.split(",")[0])).size).toBe(6107);
  expect(text).toContain('"\'=SUM(1,2)"');
  await page.setViewportSize({ width: 390, height: 900 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBeTruthy();
  await page.screenshot({ path: "test-results/report-attendance-mobile.png" });
});
test("deleting the last result returns to the previous valid page", async ({
  page,
}) => {
  test.setTimeout(120000);
  const keys = JSON.parse(readFileSync("../.env.keys.local", "utf8")).keys;
  const db = createClient(
    "https://xsnhwtasvujjqwzytcso.supabase.co",
    keys.find((k: { name: string }) => k.name === "service_role").api_key,
    { auth: { persistSession: false } },
  );
  const marker = "QA paging boundary " + Date.now();
  const inserted = await db
    .from("publications")
    .insert(
      Array.from({ length: 11 }, (_, i) => ({
        title: marker + " " + i,
        content: "Pagination deletion fixture",
        kind: "resource",
        author_id: fixture.accounts[0].profileId,
        department_id: fixture.departmentId,
      })),
    )
    .select("id");
  expect(inserted.error).toBeNull();
  const ids = inserted.data!.map((r) => r.id);
  try {
    await enter(page, 0);
    await page
      .getByRole("textbox", { name: "Search", exact: true })
      .fill(marker);
    await expect(
      page.getByRole("navigation", { name: "Record pagination" }),
    ).toContainText("of 11 records");
    await page.getByRole("combobox", { name: "Rows per page" }).click();
    await page.getByRole("option", { name: "10", exact: true }).click();
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(
      page.getByRole("navigation", { name: "Record pagination" }),
    ).toContainText("Page 2 of 2");
    await page
      .locator(".resource-grid article")
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Delete", exact: true })
      .click();
    await expect(
      page.getByRole("navigation", { name: "Record pagination" }),
    ).toContainText("Page 1 of 1");
    await expect(
      page.getByRole("navigation", { name: "Record pagination" }),
    ).toContainText("of 10 records");
  } finally {
    await db.from("publications").delete().in("id", ids);
  }
});
test("failed and cancelled exports never download a partial file", async ({
  page,
}) => {
  await enter(page);
  let downloads = 0;
  page.on("download", () => downloads++);
  await page.route(/\/api\/resources\?.*export=1/, (route) =>
    route.fulfill({
      status: 500,
      json: { message: "Export temporarily unavailable" },
    }),
  );
  await page
    .getByRole("button", { name: "Export all matching JSON", exact: true })
    .click();
  await expect(
    page.getByText("Export temporarily unavailable", { exact: true }),
  ).toBeVisible();
  expect(downloads).toBe(0);
  await page.unrouteAll();
  await page.route(/\/api\/resources\?.*export=1/, async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 1000));
    await route.abort().catch(() => {});
  });
  await page
    .getByRole("button", { name: "Export all matching JSON", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Cancel export", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Export all matching JSON", exact: true }),
  ).toBeEnabled();
  expect(downloads).toBe(0);
});
test("academic administration pages beyond 500 records and searches across pages", async ({
  page,
}) => {
  test.setTimeout(120000);
  await enter(page, 0, "dashboard");
  await page
    .getByText("Manage academic records and access", { exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Search academic records", exact: true })
    .fill("QA reporting department " + fixture.departmentId + " ");
  const pagination = page
    .getByRole("navigation", { name: "Record pagination" })
    .first();
  await expect(pagination).toContainText("of 600 records");
  await pagination.getByRole("button", { name: "Last", exact: true }).click();
  await expect(pagination).toContainText("Page 30 of 30");
  await page
    .getByRole("textbox", { name: "Search academic records", exact: true })
    .fill("no academic result exists");
  await expect(pagination).toContainText("0 records");
  await page.setViewportSize({ width: 390, height: 900 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBeTruthy();
  await page.screenshot({ path: "test-results/report-admin-mobile.png" });
});

test("rate-limited exports resume without losing rows", async ({ page }) => {
  test.setTimeout(120000);
  await enter(page);
  await page.clock.install();
  await page.route(
    /\/api\/resources\?.*export=1/,
    (route) =>
      route.fulfill({
        status: 429,
        json: { message: "Rate limit reached" },
        headers: { "Retry-After": "60" },
      }),
    { times: 1 },
  );
  const downloadPromise = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Export all matching JSON", exact: true })
    .click();
  await expect(
    page.getByRole("status").filter({ hasText: "Exporting" }),
  ).toContainText("Paused for rate limit");
  await page.clock.fastForward(61000);
  const download = await downloadPromise;
  expect(
    JSON.parse(readFileSync((await download.path())!, "utf8")),
  ).toHaveLength(330);
});
