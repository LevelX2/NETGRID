import { expect, test } from "@playwright/test";

test.use({ locale: "de-DE" });

test("internet administration: tabs, route reload and Back use isolated views", async ({
  page,
}, testInfo) => {
  await page.setViewportSize({ width: 360, height: 900 });
  let betaEnabled = true;
  const paths: string[] = [];
  await page.route(/\/api\//, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/card-images/warmup")
      return route.fulfill({ status: 204 });
    paths.push(path);
    if (path.endsWith("/auth/session")) {
      return route.fulfill({
        json: { internet: true, accountAdmin: true, csrfToken: "test-only" },
      });
    }
    if (path === "/api/account/access-policy") {
      return route.fulfill({
        json: {
          mode: "invite_only",
          betaAdmissionEnabled: betaEnabled,
          webUpdatesEnabled: false,
        },
      });
    }
    if (path === "/api/account/admin/invites") {
      return route.fulfill({ json: { invitations: [] } });
    }
    return route.fulfill({ status: 404, json: {} });
  });

  await page.route("**/health", (route) =>
    route.fulfill({
      json: {
        build: {
          productVersion: "1.0",
          buildNumber: "12605",
          commit: "bf3f62648121cea0928ae08cb09f8ffe81b28a45",
          dirty: false,
          startedAt: "2026-12-21T16:30:00Z",
        },
      },
    }),
  );
  await page.goto("/maintenance");
  const navigation = page.getByRole("navigation", { name: "Wartungsbereiche" });
  await expect(
    navigation.getByRole("link", { name: "Serversteuerung" }),
  ).toBeVisible();
  await expect(
    navigation.getByRole("link", { name: "Kartenbilder" }),
  ).toHaveCount(0);
  await expect(
    navigation.getByRole("link", { name: "Updates", exact: true }),
  ).toHaveCount(0);
  expect(paths).not.toContain("/api/account/admin/invites");

  const invitations = navigation.getByRole("link", { name: "Einladungen" });
  await invitations.focus();
  await expect(invitations).toBeFocused();
  await invitations.press("Enter");
  await expect(page).toHaveURL(/\/maintenance\/invitations$/);
  await expect(invitations).toHaveAttribute("aria-current", "page");
  await page.screenshot({
    path: testInfo.outputPath("backend-mobil.png"),
    style: "nextjs-portal { display: none; }",
  });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.screenshot({
    path: testInfo.outputPath("backend-desktop.png"),
    style: "nextjs-portal { display: none; }",
  });
  await page.setViewportSize({ width: 360, height: 900 });

  await expect
    .poll(() => paths.filter((x) => x === "/api/account/admin/invites").length)
    .toBeGreaterThanOrEqual(1);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(360);
  await page.goBack();
  await expect(page).toHaveURL(/\/maintenance$/);
  await expect(
    navigation.getByRole("link", { name: "Status", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await invitations.click();
  await expect(invitations).toHaveAttribute("aria-current", "page");
  const invitesBeforeReload = paths.filter(
    (x) => x === "/api/account/admin/invites",
  ).length;
  await page.reload();
  await expect(invitations).toHaveAttribute("aria-current", "page");
  await expect
    .poll(() => paths.filter((x) => x === "/api/account/admin/invites").length)
    .toBeGreaterThan(invitesBeforeReload);

  betaEnabled = false;
  await page.goto("/maintenance/controls");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "nicht verfügbar",
  );
  expect(paths).not.toContain("/api/account/beta/admin");
  await page.goto("/maintenance/updates");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "nicht verfügbar",
  );
  expect(paths).not.toContain("/api/account/admin/web-update");
});

test("LAN and unauthenticated direct routes expose only allowed views", async ({
  page,
}) => {
  let authenticated = true;
  const requests: string[] = [];
  await page.route(/\/api\//, async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/card-images/warmup")
      return route.fulfill({ status: 204 });
    requests.push(path);
    if (path.endsWith("/auth/session")) {
      return authenticated
        ? route.fulfill({ json: { csrfToken: "lan-only" } })
        : route.fulfill({ status: 401, json: {} });
    }
    if (path === "/api/account/access-policy")
      return route.fulfill({
        json: { mode: "protected", publicOverviewEnabled: true },
      });
    return route.fulfill({ status: 404, json: {} });
  });
  await page.goto("/maintenance");
  const nav = page.getByRole("navigation", { name: "Wartungsbereiche" });
  await expect(nav.getByRole("link", { name: "Servermeldung" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Kartenbilder" })).toBeVisible();
  await expect(nav.getByRole("link", { name: "Einladungen" })).toHaveCount(0);
  await page.goto("/maintenance/invitations");
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "nicht verfügbar",
  );
  expect(requests).not.toContain("/api/account/admin/invites");

  authenticated = false;
  requests.length = 0;
  await page.goto("/maintenance/accounts");
  await expect(nav).toHaveCount(0);
  await expect(page.locator("input[type=password]")).toBeVisible();
  expect(requests).not.toContain(
    "/api/storage/maintenance/accounts/access-policy",
  );
});
