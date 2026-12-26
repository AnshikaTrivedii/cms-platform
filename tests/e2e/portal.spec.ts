import { test, expect } from "@playwright/test";
async function login(
  page: import("@playwright/test").Page,
  role = "SUPER_ADMIN",
) {
  await page.goto("/login");
  await page
    .getByLabel("Email address")
    .fill(`${role.toLowerCase()}@test.invalid`);
  await page.getByLabel("Password", { exact: true }).fill("TestStaff!2026");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Platform overview" }),
  ).toBeVisible();
}
test("login keeps API tokens server-side and logout ends the browser session", async ({
  page,
  context,
}) => {
  await login(page);
  const storage = await page.evaluate(() => ({
    local: { ...localStorage },
    session: { ...sessionStorage },
  }));
  expect(JSON.stringify(storage)).not.toContain("fixture:");
  const session = await page.request.get("/api/session");
  const body = await session.json();
  expect(body).not.toHaveProperty("accessToken");
  const cookie = (await context.cookies()).find(
    (cookie) => cookie.name === "orion_staff",
  );
  expect(cookie?.httpOnly).toBe(true);
  expect(cookie?.sameSite).toBe("Lax");
  expect(cookie?.value).not.toContain("fixture:");
  const csrf = body.csrf;
  expect(
    (
      await page.request.post("/api/logout", {
        headers: { Origin: "http://evil.invalid", "x-csrf-token": csrf },
      })
    ).status(),
  ).toBe(403);
  expect(
    (await page.request.get("/api/gateway/client-data/devices")).status(),
  ).toBe(404);
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/login$/);
  expect((await page.request.get("/api/gateway/organizations")).status()).toBe(
    401,
  );
});
test("organization creation and first-admin invitations use the customer application", async ({
  page,
}) => {
  await login(page, "SALES");
  await page.getByRole("link", { name: "Organizations", exact: true }).click();
  await page.getByRole("button", { name: "New organization" }).click();
  await page
    .getByLabel("Organization name", { exact: true })
    .fill("Northwind Screens");
  await page
    .getByRole("button", { name: "Create organization", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Northwind Screens", exact: true }),
  ).toBeVisible();
  const organizations = await (
    await page.request.get("/api/gateway/organizations")
  ).json();
  expect(organizations).toContainEqual(
    expect.objectContaining({
      name: "Northwind Screens",
      slug: "northwind-screens",
    }),
  );
  expect(
    await page.getByRole("button", { name: "Activate organization" }).count(),
  ).toBe(0);
  await page.getByLabel("Full name", { exact: true }).fill("First Admin");
  await page.getByLabel("Email", { exact: true }).fill("first@example.invalid");
  await page.getByRole("button", { name: "Create invitation link" }).click();
  await expect(page.locator("code")).toHaveText(
    "http://localhost:4000/accept-invitation?token=test-invitation",
  );
  await page.goto("/platform/team");
  await expect(
    page.getByRole("heading", { name: "Access restricted" }),
  ).toBeVisible();
});
test("platform admins can set and clear a workspace storage limit", async ({
  page,
}) => {
  await login(page, "PLATFORM_ADMIN");
  await page.getByRole("link", { name: "Organizations", exact: true }).click();
  await page.getByRole("button", { name: "Storage", exact: true }).click();
  const limit = page.getByLabel("Storage limit (GB)", { exact: true });
  const save = page.getByRole("button", { name: "Save storage limit" });
  await expect(
    page.getByText("1.25 GB used · Unlimited", { exact: true }),
  ).toBeVisible();
  await limit.fill("2.5");
  await save.click();
  await expect(
    page.getByText("1.25 GB used of 2.5 GB", { exact: true }),
  ).toBeVisible();
  await limit.clear();
  await save.click();
  await expect(
    page.getByText("1.25 GB used · Unlimited", { exact: true }),
  ).toBeVisible();
});
test("super admin creates staff and billing records", async ({ page }) => {
  await login(page);
  await page.getByRole("link", { name: "Team", exact: true }).click();
  await page
    .getByRole("button", { name: "Add staff account", exact: true })
    .click();
  await page.getByLabel("Full name", { exact: true }).fill("Support Person");
  await page
    .getByLabel("Email", { exact: true })
    .fill("support-new@example.invalid");
  await page.getByLabel("Initial password").fill("Initial!2026");
  await page.getByLabel("Platform role").selectOption("SUPPORT");
  await page.getByRole("button", { name: "Create staff account" }).click();
  await expect(page.getByText("Support Person", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Billing", exact: true }).click();
  await page.getByRole("button", { name: "New plan", exact: true }).click();
  await page.getByLabel("Plan name", { exact: true }).fill("Business");
  await page.getByLabel("Currency", { exact: true }).fill("INR");
  await page.getByLabel("Reference price", { exact: true }).fill("49.99");
  await page.getByLabel("Device limit", { exact: true }).fill("10");
  await page.getByRole("button", { name: "Create plan", exact: true }).click();
  await expect(
    page.getByText("Plan version created", { exact: true }),
  ).toBeVisible();
  const plans = await (
    await page.request.get("/api/gateway/billing/plans")
  ).json();
  expect(plans).toContainEqual(
    expect.objectContaining({
      code: "business",
      version: 1,
      amountMinor: 4999,
    }),
  );
  await page
    .getByRole("button", { name: "Assign subscription", exact: true })
    .click();
  await page
    .getByRole("combobox", { name: "Organization", exact: true })
    .selectOption("org-a");
  await page
    .getByRole("combobox", { name: "Plan", exact: true })
    .selectOption("plan-1");
  await page
    .getByLabel("Reason for this change", { exact: true })
    .fill("Client onboarding");
  await page
    .getByRole("button", { name: "Assign subscription", exact: true })
    .last()
    .click();
  await expect(
    page.getByRole("heading", { name: "Acme Screens", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("10 devices", { exact: true })).toBeVisible();
});
test("support is read-only, unfinished reports are honest, and the mobile menu works", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await login(page, "SUPPORT");
  await page.getByRole("button", { name: "Open menu" }).click();
  await expect(
    page.getByRole("button", { name: "Close menu", exact: true }),
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByRole("link", { name: "Organizations", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Acme Screens", exact: true }),
  ).toBeVisible();
  expect(
    await page.getByRole("button", { name: "New organization" }).count(),
  ).toBe(0);
  await page.getByRole("button", { name: "People", exact: true }).click();
  await expect(page.getByText("Ava Client", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Open menu" }).click();
  await page.getByText("Coming soon", { exact: true }).click();
  await page.getByRole("link", { name: "Reports", exact: true }).click();
  await expect(page.getByText("NOT YET AVAILABLE")).toBeVisible();
});
test("BFF strips caller bearer tokens and organization headers", async ({
  page,
}) => {
  await login(page);
  await page.request.get("/api/gateway/organizations", {
    headers: {
      Authorization: "Bearer attacker",
      "x-organization-id": "other-tenant",
    },
  });
  const captured = await (
    await fetch("http://127.0.0.1:4011/__requests")
  ).json();
  const last = captured.at(-1);
  expect(last.authorization).toBe("Bearer fixture:SUPER_ADMIN");
  expect(last.organization).toBe(null);
});

test("staff can monitor devices across organizations and filter the fleet", async ({
  page,
}) => {
  await page.clock.install();
  await login(page, "SUPPORT");
  await expect(
    page
      .getByRole("region", { name: "Workspace at a glance" })
      .getByText("3", { exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Devices", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Devices", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Lobby Screen", exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Retail Screen", exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Not assigned", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Show technical details" }).click();
  await expect(
    page.getByRole("columnheader", { name: "Health" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Hide technical details" }).click();
  await page
    .getByRole("combobox", { name: "Organization", exact: true })
    .selectOption("org-b");
  await expect(
    page.getByRole("cell", { name: "Retail Screen", exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Lobby Screen", exact: false }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "Retail Screen", exact: false }),
  ).toBeVisible();
  const automaticRefresh = page.waitForResponse(
    (response) =>
      response.url().includes("/api/gateway/devices?") &&
      response.status() === 200,
  );
  await page.clock.fastForward(31_000);
  await automaticRefresh;
  await page
    .getByRole("combobox", { name: "Status", exact: true })
    .selectOption("online");
  await expect(
    page.getByRole("cell", { name: "Lobby Screen", exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("cell", { name: "Retail Screen", exact: false }),
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page
    .getByRole("searchbox", { name: "Search devices" })
    .fill("No match");
  await page.getByRole("button", { name: "Search", exact: true }).click();
  await expect(
    page.getByText("No devices match these filters.", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Reset", exact: true }).click();
  await page
    .getByRole("checkbox", { name: "Refresh every 30 seconds" })
    .uncheck();
  await page.getByRole("button", { name: "Refresh now", exact: true }).click();
  await expect(
    page.getByRole("cell", { name: "Retail Screen", exact: false }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(
    page.getByRole("link", { name: "Devices", exact: true }),
  ).not.toBeInViewport();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: "test-results/device-monitor-mobile.png",
    fullPage: true,
    animations: "disabled",
  });
});
