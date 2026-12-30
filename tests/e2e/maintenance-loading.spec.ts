import { expect, test } from "@playwright/test";

// Browser selection belongs to the Playwright project, not this UI contract.
test.use({ locale: "de-DE" });

test("maintenance loads on demand and reports status timeout without losing usable sections", async ({
  page,
}, testInfo) => {
  let releasePolicy!: () => void;
  const policyReady = new Promise<void>((resolve) => {
    releasePolicy = resolve;
  });
  const requests: string[] = [];
  const fullMatchId = "match_0123456789abcdef0123456789abcdef";
  const pageErrors: string[] = [];
  let summaryMode: "timeout" | "success" | "error" | "unauthorized" = "timeout";
  await page.addInitScript(() =>
    localStorage.setItem("netgrid-color-scheme", "white"),
  );
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.route("**/health", (route) =>
    route.fulfill({
      json: {
        build: {
          productVersion: "1.0",
          buildNumber: "8090",
          commit: "123abcdef",
          sourceDate: "2026-09-05T12:00:00Z",
          dirty: true,
          source: "git",
          startedAt: "2026-09-05T13:00:00Z",
        },
      },
    }),
  );
  // All API calls are intercepted: this UI regression never reads or mutates
  // the operator's maintenance session or local runtime data.
  await page.route("**/api/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/api/card-images/warmup") {
      expect(route.request().method()).toBe("OPTIONS");
      return route.fulfill({ status: 204 });
    }
    requests.push(path);
    const prefix = "/api/storage/maintenance";
    if (path === `${prefix}/auth/session`) {
      await route.fulfill({ json: { csrfToken: "ui-test-only" } });
    } else if (path === "/api/account/access-policy") {
      await route.fulfill({
        json: { mode: "simple", publicOverviewEnabled: true },
      });
    } else if (path === `${prefix}/accounts/access-policy`) {
      await route.fulfill({
        json: { policy: { mode: "simple", source: "persisted" }, accounts: [] },
      });
    } else if (path === `${prefix}/card-images/inventory`) {
      await route.fulfill({
        json: {
          schemaVersion: "netgrid-card-image-collection-inventory-v1",
          collectionId: "test",
          revision: 1,
          totalBindings: 0,
          unknownBindings: 0,
          sets: [],
        },
      });
    } else if (path === `${prefix}/card-images/inbox`) {
      await route.fulfill({
        json: { schemaVersion: "netgrid-card-image-inbox-v1", entries: [] },
      });
    } else if (
      path === `${prefix}/matches` ||
      path === `${prefix}/ai-decision-traces/matches`
    ) {
      await route.fulfill({
        json: {
          matches:
            path === `${prefix}/matches`
              ? [
                  {
                    matchId: fullMatchId,
                    status: "finished",
                    terminal: true,
                    mode: "human_vs_human",
                    retentionProtected: false,
                    matchVersion: 1,
                    createdAt: "2026-09-05T12:00:00Z",
                    updatedAt: "2026-09-05T12:00:00Z",
                    ageSeconds: 0,
                    participants: [],
                    eventCount: 0,
                    snapshotCount: 0,
                    sizes: {
                      matchRecordBytes: 0,
                      gameStateBytes: 0,
                      eventPayloadBytes: 0,
                      engineEventBytes: 0,
                      stateSnapshotBytes: 0,
                      deckSnapshotBytes: 0,
                      aiDecisionTraceBytes: 0,
                      pendingUndoBytes: 0,
                      startLobbyBytes: 0,
                      approximateTotalBytes: 0,
                    },
                  },
                ]
              : [],
        },
      });
    } else if (path === `${prefix}/cleanup/policy`) {
      await policyReady;
      await route.fulfill({
        json: {
          enabled: true,
          intervalMinutes: 60,
          statuses: ["finished"],
          olderThanDays: 3,
          limit: 500,
        },
      });
    } else if (path === `${prefix}/summary`) {
      if (summaryMode === "timeout") return;
      if (summaryMode === "unauthorized") {
        await route.fulfill({
          status: 401,
          json: { error: { code: "maintenance_auth_required" } },
        });
        return;
      }
      if (summaryMode === "error") {
        await route.fulfill({
          status: 503,
          json: {
            error: {
              code: "storage_read_failed",
              message: "Statusdiagnose: storage_read_failed",
            },
          },
        });
        return;
      }
      await route.fulfill({
        json: {
          backendOpsVersion: "Backend 0.5",
          generatedAt: "2026-09-05T12:00:00Z",
          database: {
            fileName: "ui-test.sqlite",
            fileSizeBytes: 4096,
            pageSize: 4096,
            pageCount: 1,
            freelistCount: 0,
          },
          schemaVersion: 3,
          storageFormat: "netgrid_multiplayer_sqlite",
          matchCount: 0,
          terminalCount: 0,
          nonTerminalCount: 0,
          matchCountsByStatus: {},
          matchCountsByMode: {},
          tableSizes: [
            {
              key: "game_states",
              label: "Aktuelle GameStates",
              rowCount: 1,
              approximatePayloadBytes: 1024,
            },
          ],
          largestMatches: [],
        },
      });
    } else {
      await route.abort();
    }
  });
  await page.goto("/maintenance");
  await expect(
    page.getByText(/Wähle oben den gewünschten Bereich/),
  ).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "Versionsstände" }),
  ).toContainText("Build 8090");
  await expect(
    page.getByRole("complementary", { name: "Versionsstände" }),
  ).toContainText("gestartet");
  await expect(
    page.getByRole("button", { name: "Aktualisieren", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("link", { name: "Spielerkonten", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Kartenbilder", exact: true }),
  ).toBeVisible();
  await page.locator("summary").filter({ hasText: "Passwort ändern" }).click();
  await expect(
    page.getByPlaceholder("Aktuelles Passwort", { exact: true }),
  ).toBeVisible();
  expect(
    requests.every(
      (path) =>
        path.endsWith("/auth/session") || path === "/api/account/access-policy",
    ),
  ).toBe(true);
  await page.locator("summary").filter({ hasText: "Passwort ändern" }).click();

  const sessionChecks = requests.filter((path) =>
    path.endsWith("/auth/session"),
  ).length;
  await expect(page.locator("html")).toHaveAttribute("data-theme", "white");
  const dayBackground = await page.evaluate(() => {
    const swatch = document.createElement("span");
    swatch.style.color = getComputedStyle(document.documentElement)
      .getPropertyValue("--panel")
      .trim();
    return swatch.style.color;
  });
  await page.getByRole("link", { name: "Spielerkonten", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Spielerkonten", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".maintenanceLocaleSelect")).toHaveCount(1);
  const chooser = page.locator(".maintenanceLocaleSelect");
  const trigger = chooser.getByRole("button");
  const choose = async (target: "de" | "en" | "fr") => {
    await trigger.click();
    await chooser
      .getByRole("menuitemradio")
      .filter({
        has: page.locator(`svg[data-locale-flag="${target}"]`),
      })
      .click();
    await expect(
      trigger.locator(`svg[data-locale-flag="${target}"]`),
    ).toBeVisible();
  };
  await expect(trigger.locator('svg[data-locale-flag="de"]')).toBeVisible();
  await trigger.press("ArrowDown");
  await expect(
    chooser.getByRole("menuitemradio", { checked: true }),
  ).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("link", { name: "Player accounts", exact: true }),
  ).toBeVisible();
  await choose("de");
  await expect(
    page.getByRole("link", { name: "Spielerkonten", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText(/Wähle oben den gewünschten Bereich/),
  ).toHaveCount(0);
  await expect(
    page.getByText("Maintenance Control Plane", { exact: true }),
  ).toHaveCount(0);
  await expect(page.getByRole("main").locator("section").first()).toHaveCSS(
    "background-color",
    dayBackground,
  );
  await page.screenshot({ path: testInfo.outputPath("accounts-day.png") });
  await page.evaluate(() => {
    localStorage.setItem("netgrid-color-scheme", "black");
    window.dispatchEvent(
      new StorageEvent("storage", {
        key: "netgrid-color-scheme",
        newValue: "black",
      }),
    );
  });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "black");
  await expect(page.getByRole("main").locator("section").first()).not.toHaveCSS(
    "background-color",
    dayBackground,
  );
  await page.screenshot({ path: testInfo.outputPath("accounts-night.png") });
  await page.getByRole("link", { name: "Kartenbilder", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Kartenbilder", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.locator(".maintenanceLocaleSelect")).toHaveCount(1);
  await Promise.all([
    page.waitForURL(/\/maintenance$/),
    page.getByRole("link", { name: "Maintenance", exact: true }).click(),
  ]);
  await expect(
    page.getByText(/Wähle oben den gewünschten Bereich/),
  ).toBeVisible();
  expect(requests.some((path) => path.endsWith("/summary"))).toBe(false);
  // Document navigation protects unsaved forms on Back/reload and
  // revalidates the maintenance session before mounting route data.
  expect(
    requests.filter((path) => path.endsWith("/auth/session")).length,
  ).toBeGreaterThan(sessionChecks);
  await expect(page.locator(".maintenanceTopbar")).toHaveCount(1);
  await Promise.all([
    page.waitForURL(/\/maintenance\/status$/),
    page.getByRole("link", { name: "Status", exact: true }).click(),
  ]);
  const cleanup = page.locator("summary").filter({ hasText: /^Cleanup$/ });
  await cleanup.click();
  const automatic = page.getByRole("checkbox", {
    name: "Stündlich automatisch prüfen",
  });
  await expect
    .poll(() => requests.some((path) => path.endsWith("/cleanup/policy")))
    .toBe(true);
  await expect(automatic).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Speichern", exact: true }),
  ).toHaveCount(0);
  releasePolicy();
  await expect(automatic).toBeChecked();
  await cleanup.click();
  await expect(page.getByText("75%", { exact: true })).toBeVisible();
  await expect(page.getByText("Unvollständig", { exact: true })).toBeVisible({
    timeout: 15_000,
  });
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "nach 10 Sekunden",
  );
  await expect(page.getByText("fertig", { exact: true })).toHaveCount(0);
  const loadStatus = page.locator('main section[aria-live="polite"]');
  await choose("en");
  await expect(loadStatus).toContainText("within 10 seconds");
  await expect(loadStatus).toContainText(
    "At least one section could not be loaded",
  );
  await choose("de");
  await expect(loadStatus).toContainText("nach 10 Sekunden");

  await expect(
    page.getByRole("heading", { name: "Matchliste", exact: true }),
  ).toBeVisible();
  const beforeFilter = requests.length;
  await expect(
    page.locator("td code").filter({ hasText: fullMatchId }),
  ).toHaveText(fullMatchId);
  await page.getByRole("button", { name: "Anwenden", exact: true }).click();
  await expect(
    page.getByText("Filter angewendet. Matchliste ist geladen.", {
      exact: true,
    }),
  ).toBeVisible();
  expect(requests.slice(beforeFilter)).toEqual([
    "/api/storage/maintenance/matches",
  ]);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "nach 10 Sekunden",
  );

  summaryMode = "success";
  await page
    .getByRole("button", { name: "Aktualisieren", exact: true })
    .click();
  await expect(
    page.getByText("Wartungsdaten sind geladen.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("fertig", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
  const loadedRequests = requests.length;
  await choose("en");
  for (const text of [
    "Maintenance data is loaded.",
    "Backend and database status",
    "Match list from the database",
    "Decision log status",
    "Cleanup policy",
  ])
    await expect(loadStatus).toContainText(text);
  await expect(loadStatus).not.toContainText(
    /Wartungsdaten|Datenbank|Entscheidungsprotokolle|Cleanup-Policy/,
  );
  await expect(
    page.getByRole("columnheader", { name: "Age", exact: true }),
  ).toBeVisible();
  await page
    .locator("summary")
    .filter({ hasText: "Storage diagnostics and breakdown" })
    .click();
  await page
    .locator("summary")
    .filter({ hasText: "Tables and payloads" })
    .click();
  await expect(
    page.getByRole("cell", { name: "Current game states" }),
  ).toBeVisible();
  await trigger.click();
  for (const locale of ["de", "en", "fr"]) {
    await expect(
      chooser.getByRole("menuitemradio").filter({
        has: page.locator(`svg[data-locale-flag="${locale}"]`),
      }),
    ).toHaveCount(1);
  }
  await page.screenshot({ path: testInfo.outputPath("status-flags.png") });
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await choose("fr");
  await expect(loadStatus).toContainText(
    "Les données de maintenance sont chargées.",
  );
  await expect(loadStatus).toContainText("État des journaux des décisions");
  await expect(
    page.getByRole("cell", { name: "États de jeu actuels" }),
  ).toBeVisible();
  await choose("de");
  await expect(loadStatus).toContainText("Wartungsdaten sind geladen.");
  expect(requests.slice(loadedRequests)).toEqual([]);

  summaryMode = "error";
  await page
    .getByRole("button", { name: "Aktualisieren", exact: true })
    .click();
  await expect(page.getByText("Unvollständig", { exact: true })).toBeVisible();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Statusdiagnose: storage_read_failed",
  );
  await choose("en");
  await expect(loadStatus).toContainText(
    "Status diagnostic: storage_read_failed",
  );
  await choose("de");
  summaryMode = "unauthorized";
  await page
    .getByRole("button", { name: "Aktualisieren", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Anmelden", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Wartungsbereiche" }),
  ).toHaveCount(0);
  await expect(
    page.getByText("Statusdiagnose: storage_read_failed"),
  ).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(trigger.locator('svg[data-locale-flag="de"]')).toBeVisible();
  const input = page.locator("#maintenance-login-password");
  await input.fill("draft");
  await trigger.click();
  for (const locale of ["de", "en", "fr"]) {
    await expect(
      chooser.getByRole("menu").locator(`svg[data-locale-flag="${locale}"]`),
    ).toBeInViewport({ ratio: 1 });
  }
  await page.screenshot({ path: testInfo.outputPath("login-flags.png") });
  await chooser.getByRole("menuitemradio", { name: "Englisch" }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(trigger.locator('svg[data-locale-flag="en"]')).toBeVisible();
  await expect(input).toHaveValue("draft");
  expect(pageErrors).toEqual([]);
});
