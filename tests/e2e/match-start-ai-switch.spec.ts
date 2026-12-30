import { expect, test } from "@playwright/test";
import type { AccountMatchStartPreferences } from "../../apps/web/features/account/account-match-start-preferences-client";
import { BASE_URL, waitForMatchStartPreferences } from "./helpers/match-flow";

test("Gespeichertes KI gegen KI wechselt bei gesperrter Spielart auf Mensch gegen KI", async ({
  page,
  context,
}) => {
  const server = process.env.NETGRID_E2E_SERVER_URL;
  if (!server) throw new Error("isolated_e2e_server_url_missing");
  await context.addCookies([
    { name: "netgrid.locale", value: "de", url: BASE_URL },
  ]);
  const login = await page.request.post(server + "/api/account/login", {
    headers: { origin: BASE_URL },
    data: {
      loginName: "stats_alpha",
      password: "Statistik Browser Alpha 2026!",
    },
  });
  expect(login.ok()).toBe(true);

  // The isolated server uses the local profile. Supply a seated beta status
  // and keep this account's start preferences private to the test.
  let aiVsAiOpen = true;
  await page.route("**/api/account/access-policy", (route) =>
    route.fulfill({
      json: {
        mode: "invite_only",
        source: "configured_default",
        selfServiceEnabled: false,
        betaAdmissionEnabled: true,
        publicOverviewEnabled: true,
      },
    }),
  );
  await page.route("**/api/account/beta", (route) =>
    route.fulfill({
      json: {
        state: "seated",
        admissionOpen: true,
        newMatchesOpen: true,
        aiVsAiOpen,
        maintenance: "off",
        serverTime: Date.now(),
        limit: 20,
        used: 1,
      },
    }),
  );
  let saved: AccountMatchStartPreferences | null = null;
  await page.route("**/api/account/match-start-preferences", (route) => {
    const request = route.request();
    if (request.method() === "PUT") saved = request.postDataJSON().preferences;
    return route.fulfill({
      json: { preferences: saved, invalidDeckSlots: [] },
    });
  });
  async function openStartMenu() {
    const restored = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/account/match-start-preferences") &&
        response.request().method() === "GET",
    );
    await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
    await expect(
      page.getByRole("button", { name: /StatsAlpha.*Profil/ }),
    ).toBeVisible();
    const response = await restored;
    expect(response.ok()).toBe(true);
    if (!aiVsAiOpen)
      expect((await response.json()).preferences.playMode).toBe("ai_vs_ai");
    await page.getByRole("button", { name: "Neues Spiel", exact: true }).click();
    await expect(page.getByTestId("match-start-account-name")).toBeVisible();
    await waitForMatchStartPreferences(page);
  }
  const ai = page.getByTestId("play-mode-ai-vs-ai");
  const human = page.getByTestId("play-mode-human-vs-ai");
  await openStartMenu();
  await ai.click();
  await expect.poll(() => saved?.playMode).toBe("ai_vs_ai");
  await openStartMenu();
  await expect(ai).toHaveAttribute("aria-pressed", "true");
  aiVsAiOpen = false;
  await openStartMenu();
  await expect(ai).toHaveCount(0);
  await expect(human).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("play-mode-human-vs-human")).toHaveAttribute(
    "aria-pressed",
    "false",
  );
  await expect(page.getByLabel("Deine Seite")).toBeVisible();
});
