import { expect, test, type Page, type WebSocket } from "@playwright/test";
import type { ApiCreateMatchResponse } from "../../packages/shared/src/index";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import {
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
} from "../../packages/runtime-data/src/product-default-decks";
import {
  BASE_URL,
  createHumanVsAiGame,
  openApp,
  selectMatchStartDeck,
} from "./helpers/match-flow";

const server = process.env.NETGRID_E2E_SERVER_URL;
async function signedIn(page: Page) {
  if (!server) throw new Error("isolated_e2e_server_url_missing");
  await page
    .context()
    .addCookies([{ name: "netgrid.locale", value: "de", url: BASE_URL }]);
  const login = await page.request.post(server + "/api/account/login", {
    headers: { origin: BASE_URL },
    data: {
      loginName: "stats_alpha",
      password: "Statistik Browser Alpha 2026!",
    },
  });
  expect(login.ok()).toBe(true);
}
async function start(
  page: Page,
  side: "runner" | "corp",
  visibility: "public" | "private" | "excluded",
) {
  await openApp(page);
  await page.getByTestId("play-mode-human-vs-ai").click();
  await page.getByLabel("Deine Seite").selectOption(side);
  await selectMatchStartDeck(
    page,
    "Runner-Deck für dieses Spiel",
    PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
  );
  await selectMatchStartDeck(
    page,
    "Korp-Deck für dieses Spiel",
    PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  );
  const advanced = page.getByTestId("advanced-match-options");
  if ((await advanced.getAttribute("open")) === null)
    await advanced.locator("summary").click();
  await page
    .getByLabel("Öffentliches Spiel", { exact: true })
    .setChecked(visibility !== "private");
  if (visibility !== "private")
    await page
      .getByTestId("match-start-spectators-toggle")
      .setChecked(visibility === "public");
  await page.getByLabel("Computer-Decks", { exact: true }).selectOption("fixed");
  const response = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/matches" &&
      response.request().method() === "POST",
  );
  await page.getByTestId("create-match").click();
  const created = (await (await response).json()) as ApiCreateMatchResponse;
  expect(created.canAbortWithoutRating).toBe(true);
  await expect(page.getByTestId("active-game")).toBeVisible({
    timeout: 45_000,
  });
  await expect(
    page.getByRole("button", {
      name: de.AppShell.topbar.abortMatch,
      exact: true,
    }),
  ).toBeVisible();
  return created;
}
async function abort(page: Page) {
  await page
    .getByRole("button", { name: de.AppShell.topbar.abortMatch, exact: true })
    .click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText(de.Notices.abortMatchMessage);
  const response = page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith("/abort"),
  );
  await dialog
    .getByRole("button", { name: de.Notices.abortMatchConfirm })
    .click();
  const completed = await response;
  expect(completed.ok()).toBe(true);
  const result = await completed.json();
  expect(result.actorPayload.matchStatus).toBe("cancelled");
  expect(result.actorPayload.lifecycleResult.reason).toBe("match_aborted");
  expect(result.actorPayload.lifecycleResult.winnerSide).toBeUndefined();
  expect(result.actorPayload.lifecycleResult.loserSide).toBeUndefined();
  expect(result.actorPayload.resultSummary).toBeUndefined();
  await expect(page.getByTestId("setup-screen")).toBeVisible();
  await expect(
    page.getByText(de.Notices.matchAborted, { exact: true }),
  ).toBeVisible();
}

test("paused public human-AI game disappears, closes viewer board and resumes before unrated abort", async ({
  page,
  browser,
}) => {
  test.setTimeout(180_000);
  await signedIn(page);
  const created = await start(page, "runner", "public");
  const spectator = await browser.newContext();
  const direct = await browser.newContext();
  const returningContext = await browser.newContext();
  try {
    await spectator.addCookies([
      { name: "netgrid.locale", value: "en", url: BASE_URL },
    ]);
    await direct.addCookies([
      { name: "netgrid.locale", value: "fr", url: BASE_URL },
    ]);
    const spectatorPage = await spectator.newPage();
    const publicPage = await spectator.newPage();
    const target = `/spectate?matchId=${encodeURIComponent(created.matchId)}`;
    await spectatorPage.goto(BASE_URL + target);
    await expect(spectatorPage.getByTestId("spectator-status")).toContainText(
      en.Spectate.live,
    );
    await expect(spectatorPage.getByTestId("active-board")).toBeVisible();
    await publicPage.goto(BASE_URL);
    await publicPage
      .getByRole("button", { name: en.AppShell.navigation.games, exact: true })
      .click();
    const panel = publicPage.getByTestId("public-games-panel");
    await panel.locator("select").selectOption("all");
    const listed = panel.locator(`a[href="${target}"]`);
    await expect(listed).toBeVisible();
    await spectatorPage.bringToFront();
    await page.close();
    await expect(
      spectatorPage.getByText(en.Spectate.matchInterrupted, { exact: true }),
    ).toBeVisible({ timeout: 65_000 });
    await expect(spectatorPage.getByTestId("active-board")).toHaveCount(0);
    const unchanged = await spectatorPage.waitForResponse(async (response) => {
      if (
        new URL(response.url()).pathname !==
          `/api/public/matches/${created.matchId}/spectator` ||
        !response.ok()
      )
        return false;
      return (await response.json()).status === "unchanged";
    });
    expect(new URL(unchanged.url()).searchParams.get("after")).toBe("");
    await expect(
      spectatorPage.getByText(en.Spectate.matchInterrupted, { exact: true }),
    ).toBeVisible();
    await expect(spectatorPage.getByTestId("active-board")).toHaveCount(0);
    const directPage = await direct.newPage();
    await directPage.goto(BASE_URL + target);
    await expect(
      directPage.getByText(fr.Spectate.matchInterrupted, { exact: true }),
    ).toBeVisible();
    await expect(directPage.getByTestId("active-board")).toHaveCount(0);
    await publicPage.bringToFront();
    await panel.getByTestId("refresh-public-games").click();
    await expect(listed).toHaveCount(0);

    // A fresh device has no saved seat token; exercise the explicit owned-game
    // list instead of the existing automatic same-device recovery.
    const returning = await returningContext.newPage();
    let confirmedReady = false;
    returning.on("websocket", (socket) =>
      socket.on("framereceived", ({ payload }) => {
        try {
          const message = JSON.parse(String(payload));
          if (
            message.type === "account_ready" &&
            typeof message.payload.readyId === "string"
          )
            confirmedReady = true;
        } catch {
          /* not JSON */
        }
      }),
    );
    await signedIn(returning);
    await returning.goto(BASE_URL);
    await expect(returning.locator(".entryTabs .playerIdentity")).toBeVisible();
    await returning
      .getByRole("button", { name: de.AppShell.navigation.recent, exact: true })
      .click();
    const owned = returning.locator(".continueGames");
    await expect(
      owned.getByText(de.MatchInterruption.reason.offline, { exact: false }),
    ).toBeVisible();
    await expect.poll(() => confirmedReady).toBe(true);
    const rejoin = returning.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          `/api/account/matches/${created.matchId}/resume` &&
        response.request().method() === "POST",
    );
    await owned
      .getByRole("button", { name: de.MatchInterruption.resume, exact: true })
      .click();
    const resumed = await (await rejoin).json();
    expect(resumed.matchId).toBe(created.matchId);
    expect(resumed.playerView.stateVersion).toBe(
      created.playerView?.stateVersion,
    );
    await expect(returning.getByTestId("active-game")).toBeVisible();
    await spectatorPage.bringToFront();
    await expect(spectatorPage.getByTestId("active-board")).toBeVisible();
    await directPage.bringToFront();
    await expect(directPage.getByTestId("active-board")).toBeVisible();
    await publicPage.bringToFront();
    await panel.getByTestId("refresh-public-games").click();
    await expect(listed).toBeVisible();
    await returning.bringToFront();
    await abort(returning);
  } finally {
    await spectator.close();
    await direct.close();
    await returningContext.close();
  }
});

for (const visibility of ["private", "excluded"] as const) {
  test(`unrated abort for Corp and spectator denied for ${visibility} game`, async ({
    page,
    browser,
  }) => {
    await signedIn(page);
    const created = await start(page, "corp", visibility);
    const observer = await browser.newContext();
    try {
      await observer.addCookies([
        { name: "netgrid.locale", value: "de", url: BASE_URL },
      ]);
      const viewer = await observer.newPage();
      await viewer.goto(
        BASE_URL + `/spectate?matchId=${encodeURIComponent(created.matchId)}`,
      );
      await expect(
        viewer.getByText(de.Spectate.unavailable, { exact: true }),
      ).toBeVisible();
      await expect(viewer.getByTestId("active-board")).toHaveCount(0);
      await page.reload();
      await expect(page.getByTestId("active-game")).toBeVisible();
      await viewer.reload();
      await expect(
        viewer.getByText(de.Spectate.unavailable, { exact: true }),
      ).toBeVisible();
      await expect(viewer.getByTestId("active-board")).toHaveCount(0);
      await abort(page);
    } finally {
      await observer.close();
    }
  });
}

test("Fensterhalt im Profil behält die laufende Spielverbindung", async ({
  page,
}) => {
  await signedIn(page);
  const joins: WebSocket[] = [];
  page.on("websocket", (socket) => {
    if (new URL(socket.url()).pathname !== "/ws") return;
    socket.on("framesent", ({ payload }) => {
      if (JSON.parse(String(payload)).type === "join_match") joins.push(socket);
    });
  });
  await createHumanVsAiGame(page, "window-hold-profile", "corp");
  await expect(page.getByTestId("match-start-logo-overlay")).toBeHidden();
  const hold = page.locator(".priorityHoldToggle").first();
  await expect(hold).toHaveAttribute("aria-disabled", "false");
  await expect(hold).toHaveAttribute("data-window-hold-mode", "off");
  const connection = joins.at(-1)!;
  const initialJoins = joins.length;
  expect(initialJoins).toBeGreaterThan(0);
  const confirmed: string[] = [];
  connection.on("framereceived", ({ payload }) => {
    const message = JSON.parse(String(payload));
    if (message.type === "window_hold_updated")
      confirmed.push(message.payload.mode);
  });
  await page.route("**/api/account/ui-preferences", async (route) => {
    const request = route.request();
    if (request.method() === "PUT" && request.postDataJSON().options?.gameplay) {
      // Keep the write pending until the controls have actually locked.
      await expect(hold).toHaveAttribute("aria-disabled", "true");
      expect(connection.isClosed()).toBe(false);
    }
    await route.continue();
  });
  for (const mode of ["normal", "reinforced", "off"]) {
    const saved = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/account/ui-preferences") &&
        response.request().method() === "PUT" &&
        !!response.request().postDataJSON().options?.gameplay,
    );
    await hold.click();
    expect((await saved).ok()).toBe(true);
    await expect(hold).toHaveAttribute("data-window-hold-mode", mode);
    await expect(hold).toHaveAttribute("aria-disabled", "false");
    expect(connection.isClosed()).toBe(false);
    expect(joins).toHaveLength(initialJoins);
    await expect.poll(() => confirmed.at(-1)).toBe(mode);
    await expect(page.getByText(de.Notices.serverOffline)).toHaveCount(0);
  }
  await abort(page);
});

test("first regular action removes abort, stale abort is rejected and concede remains a loss", async ({
  page,
}) => {
  await signedIn(page);
  const createdResponse = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/matches" &&
      response.request().method() === "POST",
  );
  await createHumanVsAiGame(page, "match-interruption-first-action", "corp");
  const created = (await (
    await createdResponse
  ).json()) as ApiCreateMatchResponse;
  const abortButton = page.getByRole("button", {
    name: de.AppShell.topbar.abortMatch,
    exact: true,
  });
  // The actual setup helper completes mulligans and the mandatory first draw.
  await expect(abortButton).toBeVisible();
  await page
    .locator('[data-testid="action-button"][data-action-type="gain_credit"]')
    .first()
    .click();
  await expect(abortButton).toHaveCount(0);
  const stale = await page.request.post(
    server + `/api/matches/${created.matchId}/abort`,
    {
      headers: { origin: BASE_URL },
      data: {
        side: "corp",
        sessionToken: created.hostSessionToken,
        knownMatchVersion: created.matchVersion,
      },
    },
  );
  expect(stale.status()).toBe(409);
  const rejected = await stale.json();
  expect(rejected.ok).toBe(false);
  expect(rejected.error.code).toBe("match_abort_unavailable");
  expect(rejected.payload.matchStatus).toBe("active");
  expect(rejected.payload.canAbortWithoutRating).toBeUndefined();
  expect(rejected.payload.resultSummary).toBeUndefined();
  await expect(page.getByTestId("active-game")).toBeVisible();
  await expect(abortButton).toHaveCount(0);

  await page
    .getByRole("button", { name: de.MatchInterruption.partie, exact: true })
    .click();
  await page
    .getByRole("button", { name: de.AppShell.topbar.forfeit, exact: true })
    .click();
  const forfeit = page.getByRole("alertdialog", {
    name: de.Notices.forfeitTitle,
  });
  const forfeitResponse = page.waitForResponse((response) =>
    new URL(response.url()).pathname.endsWith("/forfeit"),
  );
  await forfeit
    .getByRole("button", { name: de.Notices.forfeitConfirm })
    .click();
  const conceded = await forfeitResponse;
  expect(conceded.ok()).toBe(true);
  const terminal = (await conceded.json()).actorPayload;
  expect(terminal.matchStatus).toBe("forfeited");
  expect(terminal.resultSummary.winnerSide).toBe("runner");
  expect(terminal.resultSummary.loserSide).toBe("corp");
});
