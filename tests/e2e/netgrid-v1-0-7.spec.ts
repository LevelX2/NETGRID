import { expect, test } from "@playwright/test";
import { GAMEPLAY_SETTINGS_STORAGE_KEY } from "../../apps/web/lib/storage-keys";
import { stat } from "node:fs/promises";
import path from "node:path";
import names from "../../apps/web/i18n/standard-deck-names.json" with { type: "json" };
import deckCatalog from "../../data/decks/standard-deck-catalog-1.0.0.json" with { type: "json" };
import {
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
} from "../../packages/runtime-data/src/product-default-decks";
import {
  BASE_URL,
  createHumanVsAiGame,
  createHumanVsHumanLobby,
  createHumanVsHumanSeriesLobby,
  exerciseCardDisplayModes,
  expectActiveBoardBasics,
  expectNoCriticalLayoutOverflow,
  installFirstCorpCard,
  joinHumanVsHumanLobby,
  newContextPage,
  readyAndWaitForActive,
  saveFlowScreenshot,
} from "./helpers/match-flow";
import {
  captureServerFrames,
  expectNoDomOrLocalStorageLeaks,
  expectNoServerPayloadLeaks,
  expectRecentSessionsAreSanitized,
} from "./helpers/leak-scan";
import { VIEWPORTS } from "./helpers/viewports";
import { mockDiagnosticAccount } from "./helpers/diagnostic-account";

function standardDeckName(snapshotId: string): string {
  const deck = deckCatalog.decks.find(
    (entry) => `standard_${entry.standardDeckId}_${entry.version}` === snapshotId,
  );
  if (!deck) throw new Error(`Missing browser test deck for ${snapshotId}`);
  return names[deck.standardDeckId as keyof typeof names].de;
}

const runnerDeckName = standardDeckName(PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID);
const corpDeckName = standardDeckName(PRODUCT_DEFAULT_CORP_SNAPSHOT_ID);

test.describe("V1.0.7 Browser-E2E und Visual QA", () => {
  test("Startseite und Deckeditor laden nur ihre Katalogdaten", async ({ page }) => {
    const switchRole = await mockDiagnosticAccount(page);
    await page.route("**/api/account/decks", (route) => {
      const request = route.request();
      if (request.method() === "GET")
        return route.fulfill({ json: { decks: [], quota: { limit: 50, used: 0, remaining: 50 } } });
      if (request.method() !== "POST") return route.continue();
      const now = new Date().toISOString();
      const deck = {
        ...request.postDataJSON().deck,
        deckId: "diagnostic-runner",
        deckVersion: "1",
        validationStatus: "needs_revalidation",
        createdAt: now,
        updatedAt: now,
      };
      return route.fulfill({
        json: {
          deck: { cloudDeckId: deck.deckId, deckVersion: 1, deck, validationStatus: deck.validationStatus, createdAt: now, updatedAt: now },
          quota: { limit: 50, used: 1, remaining: 49 },
        },
      });
    });
    await page.addInitScript(() => {
      localStorage.setItem("netgrid.ai-detail-information.enabled", "true");
    });
    let profileRequests = 0;
    await page.route("**/api/decks/strategy-profile", (route) => {
      profileRequests++;
      return route.fulfill({
        json: { status: "unavailable", reason: "Diagnose-Testantwort" },
      });
    });
    const requests: string[] = [];
    // Count completed transfers, excluding aborted Strict Mode requests.
    page.on("requestfinished", (request) => {
      const { pathname, search } = new URL(request.url());
      if (pathname.startsWith("/api/cards/catalog")) requests.push(pathname + search);
    });
    const presentation = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/cards/catalog/presentation" &&
        response.ok(),
    );
    await page.goto(BASE_URL);
    await presentation;
    await expect(page.getByTestId("setup-screen")).toBeVisible();
    await expect.poll(() => requests).toEqual(["/api/cards/catalog/presentation"]);

    const deckCatalog = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/cards/catalog/decks" &&
        response.ok(),
    );
    await page.getByRole("button", { name: "Deck-Editor", exact: true }).click();
    await deckCatalog;
    await page
      .getByRole("button", { name: "Neues Runner-Deck", exact: true })
      .click();
    await page
      .getByPlaceholder("Titel, Regeltext, Typ, Subtyp")
      .fill("hosting capacity");
    const card = page.locator(".deckLibraryCard").filter({ hasText: "Afreet" });
    await expect(card).toContainText("hosting capacity");
    await card.click();
    await expect(page.locator(".deckBuilderPreview")).toContainText(
      "hosting capacity",
    );
    await page.getByRole("button", { name: "Spiel", exact: true }).click();
    expect(requests).toEqual([
      "/api/cards/catalog/presentation",
      "/api/cards/catalog/decks",
    ]);

    await page.getByRole("button", { name: "Katalog", exact: true }).click();
    await expect(page.locator(".catalogItem").first()).toBeVisible();
    expect(requests).toContain("/api/cards/catalog/presentation?view=browse");
    expect(profileRequests).toBe(0);

    await page.getByRole("button", { name: "Deck-Editor", exact: true }).click();
    await page.getByRole("button", { name: "KI-Deckprofil ausklappen" }).click();
    await expect(page.getByTestId("deck-strategy-profile")).toContainText("Diagnose-Testantwort");
    expect(profileRequests).toBe(1);
    await switchRole("user");
    await expect(page.locator(".playerIdentity")).toHaveAttribute("title", "Test user");
    await expect(page.getByTestId("deck-strategy-profile")).toHaveCount(0);
  });

  test("Katalog verwirft eine durch eine neue Suche überholte Anfrage", async ({ page }) => {
    let signalOlderRequest!: () => void;
    const olderRequest = new Promise<void>((resolve) => { signalOlderRequest = resolve; });
    let releaseOlderRequest!: () => void;
    const olderRequestHeld = new Promise<void>((resolve) => { releaseOlderRequest = resolve; });
    const isOlderSearch = (url: URL) =>
      url.pathname === "/api/cards/catalog/presentation" && url.searchParams.get("view") === "browse" && url.searchParams.get("q") === "Afreet";
    await page.route(isOlderSearch, async (route) => {
      signalOlderRequest();
      await olderRequestHeld;
      await route.continue();
    });
    try {
      await page.goto(BASE_URL);
      await page.getByRole("button", { name: /^(Katalog|Catalog|Catalogue)$/ }).click();
      const search = page.locator("#catalogSearch");
      await search.fill("Afreet");
      await olderRequest;
      const cancelled = page.waitForEvent("requestfailed", {
        predicate: (request) => isOlderSearch(new URL(request.url())),
        timeout: 15_000,
      });
      await search.fill("Data Wall");
      await expect(page.locator(".catalogItem").filter({ hasText: "Data Wall" }).first()).toBeVisible();
      releaseOlderRequest();
      await cancelled;
      await expect(page.locator(".catalogItem").filter({ hasText: "Afreet" })).toHaveCount(0);
    } finally {
      releaseOlderRequest();
    }
  });

  test("Spieleruhr gegen die KI pausiert im Hintergrund und läuft sichtbar weiter", async ({ page }) => {
    await page.addInitScript((key) => {
      localStorage.setItem(key, JSON.stringify({ handInfo: false }));
    }, GAMEPLAY_SETTINGS_STORAGE_KEY);
    await createHumanVsAiGame(page, "player-clock-visibility");
    const clock = page.getByTestId("player-clock");
    const runnerTime = clock.locator(".playerClockSide.runner .playerClockValue");
    const decisionTime = page.getByTestId("match-clock").locator("span").last();
    await expect(clock).toHaveAttribute("aria-label", /Runner entscheidet/);
    await expect(runnerTime).not.toHaveText("0:00");

    const setVisibility = (visibility: "visible" | "hidden") =>
      page.evaluate((state) => {
        Object.defineProperty(document, "visibilityState", {
          configurable: true,
          value: state,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      }, visibility);

    await setVisibility("hidden");
    await expect(clock).toHaveAttribute("aria-label", /Spieleruhr pausiert/);
    const pausedRunnerTime = await runnerTime.innerText();
    const pausedDecisionTime = await decisionTime.innerText();
    await page.waitForTimeout(2_000);
    await expect(runnerTime).toHaveText(pausedRunnerTime);
    await expect(decisionTime).toHaveText(pausedDecisionTime);

    await setVisibility("visible");
    await expect(clock).toHaveAttribute("aria-label", /Runner entscheidet/);
    await expect(runnerTime).not.toHaveText(pausedRunnerTime);
  });

  test("Human-vs-KI Desktop prüft aktives Board, KI-Takt, Cue, Aktionen, Credits und Artefakte", async ({
    page,
  }, testInfo) => {
    const frames = captureServerFrames(page);
    await page.setViewportSize(VIEWPORTS.desktop);
    await createHumanVsAiGame(page, "v1-0-7-ai-desktop");

    await expectActiveBoardBasics(page);
    await page.locator(".matchDetailsToggle").click();
    const details = page.locator("#match-details-strip");
    await expect(details).toContainText("Eigenes Deck");
    await expect(details).toContainText("KI-Deck");
    const fields = details.locator(":scope > :not(.matchStripNotice)");
    await expect(fields.filter({ hasText: runnerDeckName })).toBeVisible();
    await expect(fields.filter({ hasText: corpDeckName })).toBeVisible();
    await page.locator(".matchDetailsToggle").click();
    await expect(page.getByTestId("server-run-action").first()).toBeVisible();
    await expect(page.getByTestId("server-run-action").first()).toHaveAttribute(
      "aria-label",
      /Run auf .+ starten/,
    );
    await page.getByRole("button", { name: "Optionen öffnen" }).click();
    await page.getByRole("button", { name: "Einzelschritt" }).click();
    await expect(
      page.getByRole("button", { name: "Einzelschritt" }),
    ).toHaveClass(/active/);
    await page
      .getByRole("button", { name: "Zurück zum aktiven Spiel" })
      .click();
    const creditBalance = page
      .locator(".sideStatusPanel.side-runner")
      .getByTestId("credit-badge")
      .locator(".statValue");
    const before = Number(await creditBalance.innerText());
    await page
      .locator('[data-testid="action-button"][data-action-type="gain_credit"]')
      .first()
      .click();
    const change = page.getByTestId("opponent-cue").getByRole("img", {
      name: `Runner, Kontostand von ${before} auf ${before + 1} Credits`,
    });
    await expect(change).toBeVisible();
    await expect(page.getByTestId("opponent-cue")).toContainText(
      "1 Credit erhalten",
    );
    await expect(page.getByTestId("opponent-cue")).toHaveAttribute(
      "data-cue-display",
      "floating",
    );
    await expect(change).toContainText("(+1)");
    await expect(creditBalance).toHaveText(String(before + 1));
    await expect(page.getByTestId("action-availability")).toContainText(
      /noch 3/i,
    );
    await page
      .locator('[data-testid="action-button"][data-action-type="end_turn"]')
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: "KI-Schritt" }),
    ).toBeEnabled();
    await page.getByRole("button", { name: "KI-Schritt" }).click();
    await expect(
      page.locator('[data-testid="opponent-cue"].actor-corp'),
    ).toBeVisible();

    await exerciseCardDisplayModes(page);
    await expectNoCriticalLayoutOverflow(page);
    await expectNoDomOrLocalStorageLeaks(page);
    expectNoServerPayloadLeaks(frames);
    await expectRecentSessionsAreSanitized(page);
    await saveFlowScreenshot(page, testInfo, "desktop-human-vs-ai-active");
  });

  test("Korp verarbeitet schnelle Credit-Klicks mit zeitnahem Feedback vor dem Zugende", async ({
    page,
  }) => {
    await page.addInitScript(() => {
      localStorage.setItem(
        "netgrid.actionCueSettings.v1",
        JSON.stringify({
          enabled: true,
          autoDismissMs: 5000,
          displayMode: "floating",
        }),
      );
      localStorage.setItem(
        "netgrid.gameplaySettings.v1",
        JSON.stringify({ autoEndTurnEnabled: false }),
      );
    });
    let holdUpdate = false;
    let submissions = 0;
    let releaseUpdate: (() => void) | undefined;
    await page.routeWebSocket("**/ws", (client) => {
      const server = client.connectToServer();
      client.onMessage((frame) => {
        if (holdUpdate && JSON.parse(String(frame)).type === "submit_action")
          submissions += 1;
        server.send(frame);
      });
      server.onMessage((frame) => {
        if (
          holdUpdate &&
          ["state_update", "state_update_delta", "state_update_view_delta_v1"].includes(JSON.parse(String(frame)).type)
        ) {
          releaseUpdate = () => client.send(frame);
          return;
        }
        client.send(frame);
      });
    });
    await createHumanVsAiGame(page, "corp-credit-flyovers", "corp");
    const gainCredit = page
      .locator('[data-testid="action-button"][data-action-type="gain_credit"]')
      .first();
    const credits = page
      .locator(".sideStatusPanel.side-corp")
      .getByTestId("credit-badge")
      .locator(".statValue");
    const before = Number(await credits.innerText());

    holdUpdate = true;
    await gainCredit.evaluate((button: HTMLButtonElement) => {
      for (let click = 0; click < 4; click += 1) button.click();
    });
    await expect.poll(() => Boolean(releaseUpdate)).toBe(true);
    expect(submissions).toBe(1);
    await expect(gainCredit).toBeDisabled();
    await expect(credits).toHaveText(String(before));
    holdUpdate = false;
    releaseUpdate!();

    for (let increase = 1; increase <= 3; increase += 1) {
      if (increase > 1) await gainCredit.click();
      await expect(credits).toHaveText(String(before + increase));
      const cue = page.getByTestId("opponent-cue");
      await expect(
        cue.getByRole("img", {
          name: `Korp, Kontostand von ${before + increase - 1} auf ${before + increase} Credits`,
        }),
      ).toBeVisible({ timeout: 1800 });
      await expect(cue).toHaveAttribute("data-cue-display", "floating");
      await expect
        .poll(() =>
          cue.locator(".floatingCueMessage").evaluate((element) =>
            Number(getComputedStyle(element).opacity),
          ),
        )
        .toBeGreaterThan(0.25);
    }

    const endTurn = page
      .locator('[data-testid="action-button"][data-action-type="end_turn"]')
      .first();
    await expect(endTurn).toBeEnabled();
    await expect(page.getByTestId("opponent-cue")).toBeHidden();
    await endTurn.click();
    await expect(endTurn).toHaveCount(0);
  });

  test("Human-vs-Human Desktop nutzt zwei getrennte Kontexte für Host, Join, Ready, Countdown und aktives Spiel", async ({
    browser,
  }, testInfo) => {
    const host = await newContextPage(browser, "desktop");
    const joiner = await newContextPage(browser, "desktop");
    const hostFrames = captureServerFrames(host.page);
    const joinerFrames = captureServerFrames(joiner.page);
    try {
      const joinUrl = await createHumanVsHumanLobby(host.page, "runner");
      await joinHumanVsHumanLobby(joiner.page, joinUrl);
      await expect(host.page.getByText("Gegenüber: Joiner V107")).toBeVisible();
      await readyAndWaitForActive(host.page, joiner.page);

      await expectActiveBoardBasics(host.page);
      await expectActiveBoardBasics(joiner.page);
      await host.page.locator(".matchDetailsToggle").click();
      const details = host.page.locator("#match-details-strip");
      await expect(details).toContainText("Eigenes Deck");
      await expect(details).not.toContainText("KI-Deck");
      const fields = details.locator(":scope > :not(.matchStripNotice)");
      await expect(fields.filter({ hasText: runnerDeckName })).toBeVisible();
      await expect(fields.filter({ hasText: corpDeckName })).toHaveCount(0);
      await host.page.locator(".matchDetailsToggle").click();
      await expectNoDomOrLocalStorageLeaks(host.page);
      await expectNoDomOrLocalStorageLeaks(joiner.page);
      expectNoServerPayloadLeaks(hostFrames);
      expectNoServerPayloadLeaks(joinerFrames);
      await expectRecentSessionsAreSanitized(host.page);
      await expectRecentSessionsAreSanitized(joiner.page);
      await saveFlowScreenshot(
        host.page,
        testInfo,
        "desktop-human-vs-human-host-active",
      );
      await saveFlowScreenshot(
        joiner.page,
        testInfo,
        "desktop-human-vs-human-joiner-active",
      );
    } finally {
      await host.context.close();
      await joiner.context.close();
    }
  });

  test("Zur Lobby über Meine Spiele nach Schließen des Gastgeber-Browsers", async ({
    browser,
    page,
  }) => {
    const host = await newContextPage(browser, "desktop");
    const fresh = await newContextPage(browser, "desktop");
    try {
      await loginStatisticsAdmin(host.page);
      const invite = await createHumanVsHumanLobby(host.page, "corp");
      await expect(host.page.getByTestId("renew-invitation")).toHaveCount(0);
      await expect(host.page.getByTestId("start-lobby")).toContainText("Du: verbunden");
      await host.context.close();
      await page.goto(invite);
      await expect(page.getByText(/Der Gastgeber ist offline/)).toBeVisible();
      await loginStatisticsAdmin(fresh.page);
      const mine = fresh.page.getByRole("button", {
        name: "Meine Spiele",
        exact: true,
      });
      const entries = fresh.page
        .getByTestId("recent-games-panel")
        .locator(".continueGame");
      await mine.click();
      const waiting = entries.filter({ hasText: "Wartet auf Mitspieler" });
      await expect(waiting).toContainText("Privat");
      await waiting.getByRole("button", { name: "Zur Lobby" }).click();
      await expect(fresh.page.getByTestId("cancel-match")).toBeEnabled();
      const renew = fresh.page.getByTestId("renew-invitation");
      await expect(renew).toHaveAccessibleDescription(
        "Dadurch wird der bisherige Einladungslink ungültig.",
      );
      await fresh.page.evaluate(() => {
        let copied = "";
        Object.defineProperty(navigator, "clipboard", {
          value: {
            writeText: async (value: string) => {
              copied = value;
            },
            readText: async () => copied,
          },
        });
      });
      const response = fresh.page.waitForResponse(
        (result) =>
          result.url().endsWith("/renew-invitation") &&
          result.request().method() === "POST",
      );
      await renew.click();
      expect((await response).headers()["cache-control"]).toContain("no-store");
      await expect(renew).toHaveCount(0);
      const renewed = await fresh.page.getByTestId("join-link").inputValue();
      expect(renewed !== invite).toBe(true);
      await fresh.page
        .getByRole("button", { name: "Link kopieren", exact: true })
        .click();
      await expect(
        fresh.page.locator(".entryNotice").filter({ hasText: "Einladungslink kopiert." }),
      ).toBeVisible();
      const copied = await fresh.page.evaluate(() =>
        navigator.clipboard.readText(),
      );
      expect(copied === renewed).toBe(true);
      await joinHumanVsHumanLobby(page, copied);
      await expect(fresh.page.getByTestId("ready-toggle")).toBeEnabled();
      await mine.click();
      await fresh.page.getByTestId("refresh-recent-games").click();
      const ready = entries.filter({ hasText: "Startbereitschaft" });
      await expect(ready).toContainText("Joiner V107");
      await fresh.page.goto("about:blank");
      const pause = page.getByText(/Der Gastgeber ist offline/);
      await expect(pause).toBeVisible();
      await fresh.page.goto(BASE_URL);
      await expect(fresh.page.getByRole("button", { name: /StatsAlpha.*Profil/ })).toBeVisible();
      await mine.click();
      await ready.getByRole("button", { name: "Zur Lobby" }).click();
      await expect(pause).toHaveCount(0);
      await expect(fresh.page.getByTestId("ready-toggle")).toBeEnabled();
      await fresh.page.getByTestId("cancel-match").click();
      await expect(fresh.page.getByTestId("start-lobby")).toHaveCount(0);
    } finally {
      await fresh.context.close();
      await host.context.close();
    }
  });

  test("Chatnamen unterscheiden Gast und Konto in Lobby und Partie", async ({
    browser,
    page,
  }) => {
    const joiner = await newContextPage(browser, "desktop");
    try {
      const invite = await createHumanVsHumanLobby(page, "runner");
      await loginStatisticsAdmin(joiner.page);
      await joinHumanVsHumanLobby(joiner.page, invite);

      for (const inGame of [false, true]) {
        if (inGame) await readyAndWaitForActive(page, joiner.page);
        const input = inGame ? ".matchChatForm input" : ".lobbyChatInput input";
        const log = inGame ? ".matchChatList" : ".lobbyChatMessages";
        for (const player of [page, joiner.page]) {
          if (inGame)
            await player
              .locator('[data-rail-title="chat"] button[aria-expanded]')
              .click();
          await player.locator(input).fill("Hallo");
          await player.locator(input).press("Enter");
        }
        for (const player of [page, joiner.page]) {
          const chat = player.locator(log);
          const mine = chat.locator(".mine strong");
          const theirs = chat.locator(".theirs strong");
          await expect(player === page ? mine : theirs).toContainText("(Gast)");
          await expect(player === page ? theirs : mine).toHaveText("StatsAlpha");
          const colors = await chat.locator("strong").evaluateAll((names) =>
            names.map((name) => getComputedStyle(name).color),
          );
          expect(new Set(colors).size).toBe(2);
        }
      }
    } finally {
      await joiner.context.close();
    }
  });

  test("Privater Spielzugang über Meine Spiele funktioniert im neuen Browser", async ({
    browser,
    page,
  }) => {
    const joiner = await newContextPage(browser, "desktop");
    const fresh = await newContextPage(browser, "desktop");
    try {
      const joinUrl = await createHumanVsHumanLobby(page, "runner", {
        hostName: "Privathost",
      });
      await loginStatisticsAdmin(joiner.page);
      await joinHumanVsHumanLobby(joiner.page, joinUrl);
      await readyAndWaitForActive(page, joiner.page);

      await loginStatisticsAdmin(fresh.page);
      await fresh.page
        .getByRole("button", { name: "Meine Spiele", exact: true })
        .click();
      const entry = fresh.page
        .getByTestId("recent-games-panel")
        .locator(".continueGame")
        .filter({ hasText: "Privathost" })
        .filter({ hasText: "StatsAlpha" });
      await expect(entry).toContainText("Privat");
      await entry.getByRole("button", { name: "Spiel fortsetzen" }).click();
      await expectActiveBoardBasics(fresh.page);
      await expectActiveBoardBasics(page);
    } finally {
      await fresh.context.close();
      await joiner.context.close();
    }
  });

  test("Das Profil merkt sich offene Bereiche bis zur nächsten Anmeldung", async ({
    page,
  }) => {
    const summaries = page.locator("details.accountSegment > summary");
    const open = page.locator("details.accountSegment[open] > summary");
    const profile = page.getByRole("button", { name: /StatsAlpha.*Profil/ });

    await loginStatisticsAdmin(page);
    await expect(summaries).toHaveText([
      "Porträt ändern",
      "Account",
      "Spielstatistik",
      "Sicherheit",
      "Administration",
    ]);
    await expect(open).toHaveCount(0);
    await summaries.filter({ hasText: "Account" }).click();
    await summaries.filter({ hasText: "Sicherheit" }).press("Enter");
    await summaries.filter({ hasText: "Administration" }).click();
    await page.getByRole("button", { name: "Spiel", exact: true }).click();
    await expect(summaries).toHaveCount(0);
    await profile.click();
    await expect(open).toHaveText(["Account", "Sicherheit", "Administration"]);

    await summaries.filter({ hasText: "Sicherheit" }).click();
    await page.reload();
    await profile.click();
    await expect(open).toHaveText(["Account", "Administration"]);

    await page
      .locator(".accountPanel")
      .getByRole("button", { name: "Abmelden", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Account", exact: true }),
    ).toBeVisible();
    await loginStatisticsAdmin(page);
    await expect(open).toHaveCount(0);
  });

  test("Private Account-Matchstatistik zeigt Account-gegen-KI und zwei getrennte Accounts", async ({
    browser,
  }) => {
    const passwordB = "Statistik Browser Beta 2026!";

    test.setTimeout(180_000);
    const alpha = await newContextPage(browser, "desktop");
    const beta = await newContextPage(browser, "narrow");
    const guest = await newContextPage(browser, "desktop");
    try {
      await loginStatisticsAdmin(alpha.page);
      const alphaSecondTab = await alpha.context.newPage();
      await alphaSecondTab.goto(BASE_URL);
      await alphaSecondTab
        .getByRole("button", { name: /StatsAlpha.*Profil/ })
        .click();
      await expect(
        alphaSecondTab.getByRole("heading", {
          name: "StatsAlpha",
          exact: true,
        }),
      ).toBeVisible();
      await alpha.page.reload();
      await alpha.page
        .getByRole("button", { name: /StatsAlpha.*Profil/ })
        .click();
      await expect(
        alpha.page.getByRole("heading", {
          name: "StatsAlpha",
          exact: true,
        }),
      ).toBeVisible();
      const betaInvite = await createBrowserAccountInvite(
        alpha.page,
        "Statistik Beta",
      );
      await activateBrowserAccount(
        beta.page,
        betaInvite,
        "stats_beta",
        passwordB,
        "StatsBeta",
      );
      await expect(beta.page.locator("details.accountSegment")).toHaveCount(4);
      await expect(
        beta.page.locator("details.accountSegment[open]"),
      ).toHaveCount(0);

      await createHumanVsAiGame(alpha.page, "account-statistics-ai-e2e");
      await forfeitAndReturnToStart(alpha.page);
      await openAccountStatistics(alpha.page);
      await expect(statisticCard(alpha.page, "Spiele")).toContainText("1");
      await expect(breakdownCard(alpha.page, "Gegen KI")).toContainText("1");
      await expect(
        alpha.page.getByText("Durch Aufgabe entschieden", { exact: true }),
      ).toBeVisible();

      const joinUrl = await createHumanVsHumanLobby(alpha.page, "runner");
      await joinHumanVsHumanLobby(beta.page, joinUrl);
      await readyAndWaitForActive(alpha.page, beta.page);
      await alpha.page.getByRole("button", { name: "Partie", exact: true }).click();
      await forfeitAndReturnToStart(alpha.page);
      await returnToStartAfterOpponentForfeit(beta.page);

      await openAccountStatistics(alpha.page);
      await expect(statisticCard(alpha.page, "Spiele")).toContainText("2");
      await expect(statisticCard(alpha.page, "Niederlagen")).toContainText("2");
      await expect(breakdownCard(alpha.page, "Gegen Account")).toContainText(
        "1",
      );
      await expect(breakdownCard(alpha.page, "Gegen KI")).toContainText("1");

      await openAccountStatistics(beta.page);
      await expect(statisticCard(beta.page, "Spiele")).toContainText("1");
      await expect(statisticCard(beta.page, "Siege")).toContainText("1");
      await expect(breakdownCard(beta.page, "Gegen Account")).toContainText(
        "1",
      );
      await expect(
        beta.page
          .getByRole("article")
          .getByText("Mensch gegen Mensch", { exact: true }),
      ).toBeVisible();
      await expectNoCriticalLayoutOverflow(beta.page);

      await alpha.page
        .getByRole("navigation", { name: "Startbereiche" })
        .getByRole("button", { name: "Abmelden", exact: true })
        .click();
      await expect(
        alpha.page.getByRole("button", { name: "Account", exact: true }),
      ).toBeVisible();

      await guest.page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
      await guest.page
        .getByRole("button", { name: "Account", exact: true })
        .click();
      await expect(
        guest.page.getByRole("region", { name: "Deine Matchstatistik" }),
      ).toHaveCount(0);
    } finally {
      await alpha.context.close();
      await beta.context.close();
      await guest.context.close();
    }
  });

  test("Profil im laufenden Spiel öffnet die Statistik und führt zur selben Partie zurück", async ({
    page,
  }) => {
    await loginStatisticsAdmin(page);
    await createHumanVsAiGame(page, "active-match-profile");
    const status = page.locator(".matchDetailsToggle");
    await status.click();
    const id = page.locator("#match-details-strip dd").nth(1);
    await expect(id).toHaveText(/\S+/);
    const matchId = await id.innerText();
    await status.click();

    const nav = page.locator(".activeWorkspaceNav");
    const profile = nav.getByRole("button", { name: "Profil öffnen" });
    await expect(profile.locator(".playerPortrait")).toBeVisible();
    await profile.press("Enter");
    await expect(profile).toHaveAttribute("aria-current", "page");
    const panel = page.getByTestId("active-match-account");
    await expect(
      panel.getByRole("heading", { name: "StatsAlpha" }),
    ).toBeVisible();
    await panel.getByText("Spielstatistik", { exact: true }).click();
    await expect(panel.locator(".accountStatisticsPanel")).toBeVisible();
    await panel.getByRole("button", { name: "Abmelden", exact: true }).click();
    const dialog = page.getByRole("alertdialog", { name: "Abmelden" });
    await expect(dialog).toContainText("Verbindung zur laufenden Partie");
    await dialog.getByRole("button", { name: "Abbrechen" }).click();
    await expect(dialog).toHaveCount(0);

    for (const width of [820, 390]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(nav.getByRole("button")).toHaveCount(7);
      for (const button of await nav.getByRole("button").all())
        await expect(button).toBeInViewport({ ratio: 1 });
    }
    await nav.getByRole("button", { name: "Optionen öffnen" }).click();
    await profile.click();
    await expect(panel.locator(".accountStatisticsPanel")).toBeVisible();
    await nav.getByRole("button", { name: "Zurück zum aktiven Spiel" }).click();
    await page.setViewportSize(VIEWPORTS.desktop);
    await expect(page.getByTestId("active-board")).toBeVisible();
    await status.click();
    await expect(id).toHaveText(matchId);
    await expect(page.getByTestId("server-run-action").first()).toBeEnabled();
  });

  test("Lobbyabbruch erhält die Auswahl nach Warten, Verlassen und Beitritt", async ({
    browser,
    page,
  }, testInfo) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    const joiner = await newContextPage(browser, "desktop");
    try {
      const firstJoinUrl = await createHumanVsHumanLobby(page, "runner");
      await page.getByTestId("cancel-match").click();
      const expectSetup = async () => {
        await expect(
          page.getByText("Lobby abgebrochen.", { exact: true }),
        ).toBeVisible();
        await expect(page.getByTestId("start-lobby")).toHaveCount(0);
        await expect(page.getByTestId("create-match")).toBeEnabled();
      };
      await expectSetup();
      const names = page.locator(
        ".matchStartDecks .deckSlotTrigger .deckSlotName",
      );
      await expect(names).toHaveText([runnerDeckName, corpDeckName]);
      for (const trigger of await page
        .locator(".matchStartDecks .deckSlotTrigger")
        .all()) {
        await trigger.click();
        await page
          .locator(
            '.deckSlotMenu:popover-open [data-deck-value^="standard_"]:enabled',
          )
          .last()
          .click();
      }
      const selected = await names.allTextContents();
      expect(selected).not.toEqual([runnerDeckName, corpDeckName]);
      const advanced = page.getByTestId("advanced-match-options");
      if ((await advanced.getAttribute("open")) === null)
        await advanced.locator("summary").click();
      await page.getByLabel("Deine Startseite").selectOption("corp");
      await page.getByLabel("Countdown").selectOption("10");
      await page
        .getByTestId("trace-rules-profile")
        .selectOption("classic_blind");
      await page.getByTestId("create-match").click();
      await expect(page.getByTestId("join-link")).toBeVisible();
      const secondJoinUrl = await page.getByTestId("join-link").inputValue();
      expect(secondJoinUrl).not.toEqual(firstJoinUrl);

      await joinHumanVsHumanLobby(joiner.page, secondJoinUrl);
      await joiner.page.getByTestId("leave-lobby").click();
      await expect(
        joiner.page.getByText("Du hast die noch nicht aktive Lobby verlassen."),
      ).toBeVisible();
      await expect(joiner.page.getByTestId("setup-screen")).toBeVisible();
      await expect(page.getByTestId("start-lobby")).toBeVisible();
      await expect(
        page.getByText("Gegenüber: Wartet auf Gegenüber"),
      ).toBeVisible();
      await saveFlowScreenshot(
        page,
        testInfo,
        "desktop-lifecycle-host-waiting-after-leave",
      );
      await page.getByTestId("cancel-match").click();
      await expectSetup();
      await expect(names).toHaveText(selected);
      await expect(page.getByLabel("Deine Startseite")).toHaveValue("corp");
      await expect(page.getByLabel("Countdown")).toHaveValue("10");
      await expect(page.getByTestId("trace-rules-profile")).toHaveValue(
        "classic_blind",
      );
      await page.getByTestId("create-match").click();
      const thirdJoinUrl = await page.getByTestId("join-link").inputValue();
      await joinHumanVsHumanLobby(joiner.page, thirdJoinUrl);
      await expect(page.getByTestId("ready-toggle")).toBeVisible();
      await page.getByTestId("cancel-match").click();
      await expectSetup();
      await expect(names).toHaveText(selected);
      await expect(
        joiner.page.getByText("Der Gastgeber hat die Lobby abgebrochen."),
      ).toBeVisible();
      await expect(joiner.page.getByTestId("start-lobby")).toHaveCount(0);
      await expect(joiner.page.getByTestId("create-match")).toBeVisible();
    } finally {
      await joiner.context.close();
    }
  });

  test("Lifecycle/Reconnect prüft Wiederverbinden und Aufgeben", async ({
    page,
  }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await createHumanVsAiGame(page, "v1-0-7-lifecycle-reconnect");
    await expect(page.getByTestId("active-game")).toBeVisible();
    await page.reload();
    await expect(page.getByTestId("active-game")).toBeVisible({
      timeout: 20_000,
    });
    await page.getByRole("button", { name: "Aufgeben" }).click();
    await expect(
      page.getByRole("alertdialog", { name: "Spiel aufgeben?" }),
    ).toBeVisible();
    await page
      .getByRole("alertdialog", { name: "Spiel aufgeben?" })
      .getByRole("button", { name: "Aufgeben" })
      .click();
    await expect(
      page.getByText(/Spiel aufgegeben|gewinnt/i).first(),
    ).toBeVisible();
    await page.getByRole("button", { name: "Board ansehen" }).click();
    await page.getByRole("button", { name: "Startbildschirm" }).click();
    await expect(page.getByTestId("setup-screen")).toBeVisible();
  });

  test("Spielende auf dem Tablet behält das Board hinter dem Ergebnisfenster", async ({
    page,
  }) => {
    await page.setViewportSize(VIEWPORTS.tablet);
    await createHumanVsAiGame(page, "v1-0-7-ai-desktop", "runner");
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => {
      if (
        /two children with the same key|maximum update depth/i.test(
          message.text(),
        )
      )
        errors.push(message.text());
    });
    const board = page.getByTestId("active-board");
    const original = await board.evaluateHandle((element) => element);
    await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
    await page
      .getByRole("alertdialog", { name: "Spiel aufgeben?" })
      .getByRole("button", { name: "Aufgeben" })
      .click();

    const result = page.getByRole("dialog");
    await expect(
      result.getByRole("button", { name: "Board ansehen" }),
    ).toBeVisible();
    await result.getByRole("button", { name: "Deckleistung" }).click();
    await page.getByRole("button", { name: "Deckleistung schließen" }).click();
    await result.getByRole("button", { name: "Board ansehen" }).click();
    await expect(result).toBeHidden();
    expect(
      await board.evaluate((current, first) => current === first, original),
    ).toBe(true);
    expect(errors).toEqual([]);
  });

  test("Seitenwechsel nach Aufgabe des Beitretenden bleibt für beide verfügbar", async ({
    page,
    browser,
  }) => {
    const joiner = await newContextPage(browser, "desktop");
    try {
      const invite = await createHumanVsHumanSeriesLobby(page);
      await joinHumanVsHumanLobby(joiner.page, invite);
      await readyAndWaitForActive(page, joiner.page);
      await joiner.page
        .getByRole("button", { name: "Aufgeben", exact: true })
        .click();
      await joiner.page
        .getByRole("alertdialog", { name: "Spiel 1 von 2 aufgeben?" })
        .getByRole("button", { name: "Aktuelles Spiel aufgeben", exact: true })
        .click();
      const next = (p: typeof page) =>
        p
          .getByRole("dialog")
          .getByRole("button", { name: "Nächstes Serienspiel", exact: true });
      await expect(next(joiner.page)).toBeVisible();
      await expect(next(page)).toBeVisible();
      await next(joiner.page).click();
      await expect(joiner.page.getByTestId("start-lobby")).toBeVisible();
      await page.reload();
      await expect(next(page)).toBeVisible();
      await next(page).click();
      for (const p of [page, joiner.page])
        await expect(p.getByTestId("active-game")).toBeVisible();
      await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
      await expect(
        page.getByRole("alertdialog", { name: "Spiel 2 von 2 aufgeben?" }),
      ).toBeVisible();
    } finally {
      await joiner.context.close();
    }
  });

  test("Gesamte Matchserie aufgeben beendet die Serie für beide Spieler", async ({
    page,
    browser,
  }) => {
    const joiner = await newContextPage(browser, "desktop");
    try {
      const invite = await createHumanVsHumanSeriesLobby(page, "corp");
      await joinHumanVsHumanLobby(joiner.page, invite);
      await readyAndWaitForActive(page, joiner.page);
      const giveUp = page.getByRole("button", {
        name: "Aufgeben",
        exact: true,
      });
      const series = page
        .getByRole("alertdialog")
        .getByRole("button", {
          name: "Gesamte Matchserie aufgeben",
          exact: true,
        });
      await giveUp.click();
      await series.click();
      await expect(
        page.getByRole("alertdialog", { name: "Gesamte Matchserie aufgeben?" }),
      ).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByRole("alertdialog")).toHaveCount(0);
      await giveUp.click();
      await series.click();
      await series.click();
      for (const p of [page, joiner.page]) {
        const result = p.getByRole("dialog");
        await expect(result).toContainText(
          "Joiner V107 hat die Matchserie gewonnen.",
        );
        await expect(result).toContainText(
          "hat die gesamte Matchserie aufgegeben.",
        );
        await expect(
          result.getByRole("button", { name: "Nächstes Serienspiel" }),
        ).toHaveCount(0);
        await expect(
          result.getByRole("button", { name: "Matchserie aufgeben" }),
        ).toHaveCount(0);
      }
    } finally {
      await joiner.context.close();
    }
  });

  test("bestätigt die Serienaufgabe zwischen zwei Spielen für beide Seiten", async ({
    page,
    browser,
  }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    const joiner = await newContextPage(browser, "desktop");
    try {
      const joinUrl = await createHumanVsHumanSeriesLobby(page);
      await joinHumanVsHumanLobby(joiner.page, joinUrl);
      await readyAndWaitForActive(page, joiner.page);

      await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
      await page
        .getByRole("alertdialog", { name: "Spiel 1 von 2 aufgeben?" })
        .getByRole("button", { name: "Aktuelles Spiel aufgeben", exact: true })
        .click();

      const result = page.getByRole("dialog");
      const forfeitSeries = result.getByRole("button", {
        name: "Matchserie aufgeben",
      });
      const confirmation = page.getByRole("alertdialog", {
        name: "Matchserie aufgeben?",
      });
      await expect(
        result.getByRole("region", { name: "Spiel 1 von 2 · Matchpunkte" }),
      ).toBeVisible();
      await forfeitSeries.click();
      await expect(confirmation).toBeVisible();
      const cancel = confirmation.getByRole("button", { name: "Abbrechen" });
      await expect(cancel).toBeFocused();
      await cancel.click();
      await expect(confirmation).toBeHidden();
      await expect(forfeitSeries).toBeFocused();
      await expect(
        result.getByRole("region", { name: "Spiel 1 von 2 · Matchpunkte" }),
      ).toBeVisible();

      await forfeitSeries.click();
      await page.keyboard.press("Escape");
      await expect(confirmation).toBeHidden();
      await expect(forfeitSeries).toBeFocused();

      await page.reload();
      await expect(
        result.getByRole("button", {
          name: "Nächstes Serienspiel",
          exact: true,
        }),
      ).toBeVisible();
      await forfeitSeries.click();
      await confirmation
        .getByRole("button", { name: "Matchserie aufgeben" })
        .click();
      for (const p of [page, joiner.page]) {
        await expect(p.getByRole("dialog")).toContainText(
          "Joiner V107 hat die Matchserie gewonnen.",
        );
        await expect(
          p
            .getByRole("dialog")
            .getByRole("button", { name: "Nächstes Serienspiel" }),
        ).toHaveCount(0);
      }
      await page.reload();
      await expect(page.getByTestId("setup-screen")).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Fortsetzen", exact: true }),
      ).toHaveCount(0);
    } finally {
      await joiner.context.close();
    }
  });

  test("Serienaufgabe beendet das Warten im bereits geöffneten Folgespiel", async ({
    page,
    browser,
  }) => {
    const joiner = await newContextPage(browser, "desktop");
    try {
      const invite = await createHumanVsHumanSeriesLobby(page);
      await joinHumanVsHumanLobby(joiner.page, invite);
      await readyAndWaitForActive(page, joiner.page);
      await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Aktuelles Spiel aufgeben" })
        .click();
      await joiner.page
        .getByRole("dialog")
        .getByRole("button", { name: "Nächstes Serienspiel" })
        .click();
      const lobby = joiner.page.getByTestId("start-lobby");
      await expect(lobby).toContainText("gewinnst du die Matchserie");
      const result = page.getByRole("dialog");
      await expect(result).toContainText("Dein Gegenüber wartet");
      await joiner.page.goto("about:blank");
      await expect(result).toContainText("endet die Matchserie ohne Gesamtsieger");
      await expect(result).not.toContainText("Dein Gegenüber wartet");
      await expect(result.getByRole("button", { name: "Nächstes Serienspiel" })).toBeVisible();
      await joiner.page.goto(BASE_URL);
      await expect(lobby).toContainText("gewinnst du die Matchserie");
      await expect(
        lobby.getByRole("button", { name: "Matchserie aufgeben" }),
      ).toBeVisible();
      await expect(result).toContainText("Dein Gegenüber wartet");
      await expect(result).not.toContainText("endet die Matchserie ohne Gesamtsieger");
      await page
        .getByRole("dialog")
        .getByRole("button", { name: "Matchserie aufgeben" })
        .click();
      await page
        .getByRole("alertdialog")
        .getByRole("button", { name: "Matchserie aufgeben" })
        .click();
      await expect(page.getByRole("dialog")).toContainText(
        "Joiner V107 hat die Matchserie gewonnen.",
      );
      await expect(lobby).toBeHidden();
      await expect(
        joiner.page.getByText(
          "Du hast die Matchserie gewonnen. Dein Gegenüber hat aufgegeben.",
        ),
      ).toBeVisible();
    } finally {
      await joiner.context.close();
    }
  });

  test("Tablet-Viewport prüft Board, Run-Ziel, direkte Server-Run-Actions und Card Display", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(VIEWPORTS.tablet);
    await createHumanVsAiGame(page, "v1-0-7-tablet-board");
    await expectActiveBoardBasics(page);
    const catalogTab = page.getByRole("button", { name: "Katalog öffnen" });
    await catalogTab.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await expect(catalogTab.getByRole("tooltip")).toBeVisible();
    await expectNoCriticalLayoutOverflow(page);
    await expect(page.getByTestId("server-run-action").first()).toBeVisible();
    await exerciseCardDisplayModes(page);
    await page.getByTestId("floating-legal-actions").getByRole("button", { name: "Aktionsfenster andocken" }).click();
    const runAction = page.getByTestId("server-run-action").first();
    const targetId = await runAction.getAttribute("data-server-id");
    const target = page.locator(
      `[data-testid="server"][data-server-id="${targetId}"]`,
    );
    const targetLabel = await target
      .locator(".serverContextButton")
      .first()
      .textContent();
    await runAction.evaluate((button) => button.scrollIntoView({ block: "center" }));
    await runAction.click();
    await expect(
      page.getByTestId("run-timeline").locator(".runTimelineServerLabel"),
    ).toHaveText(targetLabel!);
    await expect(target).toHaveClass(/activeRunTarget/);
    await expect(page.locator(".activeRunTarget")).toHaveCount(1);
    await expectNoCriticalLayoutOverflow(page);
    await expectNoDomOrLocalStorageLeaks(page);
    await saveFlowScreenshot(page, testInfo, "tablet-active-board-run");
  });

  test("Schmaler Viewport prüft Textfit, Actions, Cue-Bereich, RunTimeline und Vorschau", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize(VIEWPORTS.narrow);
    await createHumanVsAiGame(page, "v1-0-7-narrow-board");
    await expectActiveBoardBasics(page);
    await expect(page.getByTestId("server-run-action").first()).toBeVisible();
    if (
      await page
        .getByTestId("opponent-cue")
        .isVisible()
        .catch(() => false)
    ) {
      await page
        .getByRole("button", { name: /Ausblenden|Hinweis schließen/ })
        .click();
    }
    const log = page.locator(".phoneBoardBar").getByRole("button", { name: "Chronik", exact: true });
    await log.click();
    await exerciseCardDisplayModes(page);
    await log.click();
    const runAction = page.getByTestId("server-run-action").first();
    const targetId = await runAction.getAttribute("data-server-id");
    const target = page.locator(
      `[data-testid="server"][data-server-id="${targetId}"]`,
    );
    const targetLabel = await target
      .locator(".serverContextButton")
      .first()
      .textContent();
    await runAction.click();
    await expect(
      page.getByTestId("run-timeline").locator(".runTimelineServerLabel"),
    ).toHaveText(targetLabel!);
    await expect(target).toHaveClass(/activeRunTarget/);
    await expectNoCriticalLayoutOverflow(page);
    await expectNoDomOrLocalStorageLeaks(page);
    await saveFlowScreenshot(page, testInfo, "narrow-active-board-run");
  });

  test("Hidden-Info-Scan prüft verdeckte Corp-Installation ohne Titel-, DOM-, Bildpfad- oder Payload-Leak", async ({
    browser,
  }, testInfo) => {
    const corp = await newContextPage(browser, "desktop");
    const runner = await newContextPage(browser, "desktop");
    const runnerFrames = captureServerFrames(runner.page);
    try {
      const joinUrl = await createHumanVsHumanLobby(corp.page, "corp");
      await joinHumanVsHumanLobby(runner.page, joinUrl);
      await readyAndWaitForActive(corp.page, runner.page);

      const hiddenTitle = await installFirstCorpCard(corp.page);
      await expect(
        runner.page.getByTestId("hidden-card").first(),
      ).toBeVisible();
      await expect(
        runner.page.getByTestId("hidden-card").first(),
      ).toContainText("Verdeckte Karte");
      await expectNoDomOrLocalStorageLeaks(runner.page, [hiddenTitle]);
      expectNoServerPayloadLeaks(runnerFrames);
      await saveFlowScreenshot(
        corp.page,
        testInfo,
        "desktop-hidden-install-corp",
      );
      await saveFlowScreenshot(
        runner.page,
        testInfo,
        "desktop-hidden-install-runner-redacted",
      );
    } finally {
      await corp.context.close();
      await runner.context.close();
    }
  });

  test("Runtime-Isolation nutzt die temporäre SQLite-Datenbank statt normaler lokaler Runtime-Dateien", async ({
    request,
  }) => {
    const runtimePath = process.env.NETGRID_E2E_RUNTIME_PATH;
    const runtimeDir = process.env.NETGRID_E2E_RUNTIME_DIR;
    expect(runtimePath).toBeTruthy();
    expect(runtimeDir).toBeTruthy();
    expect(path.basename(runtimePath!)).toBe("netgrid.sqlite");
    expect(path.dirname(runtimePath!)).toBe(runtimeDir);
    // All writable test paths must override any inherited operator settings.
    for (const key of [
      "NETGRID_SQLITE_STORAGE_PATH",
      "NETGRID_ACCOUNT_SQLITE_PATH",
      "NETGRID_STORAGE_BACKUP_DIR",
      "NETGRID_CONNECTION_AUDIT_LOG_PATH",
      "NETGRID_MAINTENANCE_AUTH_PATH",
    ]) {
      const configured = process.env[key];
      expect(configured, key).toBeTruthy();
      expect(path.isAbsolute(configured!), key).toBe(true);
      const relative = path.relative(runtimeDir!, configured!);
      expect(relative.startsWith(".."), key).toBe(false);
      expect(path.isAbsolute(relative), key).toBe(false);
    }
    expect(process.env.NETGRID_ACCOUNT_SQLITE_PATH).toBe(runtimePath);
    expect(runtimePath).not.toContain(
      "data\\runtime\\multiplayer\\matches.json",
    );
    expect(runtimePath).not.toContain("data/runtime/multiplayer/matches.json");
    expect(runtimePath).not.toContain(
      "data\\runtime\\multiplayer\\netgrid.sqlite",
    );
    expect(runtimePath).not.toContain(
      "data/runtime/multiplayer/netgrid.sqlite",
    );
    await expect(async () => stat(runtimePath!)).toPass();
    const health = await request.get(
      `${process.env.NETGRID_E2E_SERVER_URL}/health`,
    );
    const body = (await health.json()) as {
      profile?: string;
      realtime?: { ready?: boolean };
      storage?: { kind?: string; database?: string; matchCount?: number };
    };
    expect(body.profile).toBe("local");
    expect(body.realtime?.ready).toBe(true);
    expect(body.storage?.kind).toBe("sqlite");
    expect(body.storage?.database).toBe("netgrid.sqlite");
    expect(body.storage?.matchCount).toBeUndefined();
    expect(JSON.stringify(body)).not.toMatch(
      /sessionToken|reconnectToken|joinToken|tokenHash|cardInstances|privateDeckSnapshots|privatePayload|decklist/i,
    );
  });

  test("V1.3.0 Deckvalidierung prüft legalen und illegalen privaten Formatpfad ohne Decklist-Leak", async ({
    request,
  }) => {
    const legalDeck = {
      deckId: "e2e_v130_runner",
      deckVersion: "1.3.0-local",
      name: "E2E V1.3.0 Runner",
      side: "runner",
      identityCardId: 587,
      cardPoolSnapshotId: "card-snapshot-0.8",
      cardPoolVersion: "private-local-onr-v1",
      formatProfileId: "netgrid_private_local_v1",
      formatProfileVersion: "1.3.0",
      cards: [
        { cardId: 233, quantity: 2 },
        { cardId: 251, quantity: 2 },
        { cardId: 278, quantity: 2 },
        { cardId: 286, quantity: 2 },
        { cardId: 293, quantity: 1 },
        { cardId: 297, quantity: 1 },
        { cardId: 313, quantity: 2 },
      ],
      createdAt: "2026-05-08T12:00:00.000Z",
      updatedAt: "2026-05-08T12:00:00.000Z",
    };

    const valid = await request.post("/api/decks/validate", {
      data: { deck: legalDeck },
    });
    const validBody = await valid.json();
    expect(validBody.validation.ok).toBe(true);
    expect(validBody.snapshot.formatProfileVersion).toBe("1.3.0");
    expect(validBody.snapshot.publicMetadata).not.toHaveProperty("cards");

    const invalid = await request.post("/api/decks/validate", {
      data: {
        deck: {
          ...legalDeck,
          deckId: "e2e_v130_invalid",
          cards: legalDeck.cards.map((entry) =>
            entry.cardId === 233
              ? { ...entry, quantity: 4 }
              : entry,
          ),
        },
      },
    });
    const invalidBody = await invalid.json();
    expect(invalidBody.validation.ok).toBe(false);
    expect(invalidBody.validation.errorCodes).toContain("too_many_copies");
    expect(JSON.stringify(invalidBody)).not.toMatch(
      /sessionToken|reconnectToken|joinToken|tokenHash|cardInstances|privateDeckSnapshots|privatePayload|decklist/i,
    );
  });
});

async function loginStatisticsAdmin(
  page: import("@playwright/test").Page,
): Promise<void> {
  await page.goto(BASE_URL);
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Anmeldename", exact: true })
    .fill("stats_alpha");
  await page
    .getByLabel("Passwort", { exact: true })
    .fill("Statistik Browser Alpha 2026!");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page.locator('.entryTabs [aria-current="page"]')).toHaveText("Spiele");
  await page.getByRole("button", { name: /StatsAlpha.*Profil/ }).click();
  await expect(
    page.getByRole("heading", { name: "StatsAlpha", exact: true }),
  ).toBeVisible();
}

async function createBrowserAccountInvite(
  page: import("@playwright/test").Page,
  note: string,
): Promise<string> {
  // The game profile no longer contains the administration form. Set up
  // the second player through the isolated server's account API.
  const server = process.env.NETGRID_E2E_SERVER_URL!;
  return page.evaluate(async ({ server, note }) => {
    const session = await fetch(server + "/api/account/session", { credentials: "include" });
    if (!session.ok) throw Error("Missing test admin session");
    const { csrfToken } = await session.json();
    const response = await fetch(server + "/api/account/admin/invites", {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json", "x-netgrid-csrf": csrfToken },
      body: JSON.stringify({ note }),
    });
    if (!response.ok) throw Error("Test invitation failed: " + response.status);
    const { inviteToken } = await response.json();
    return location.origin + "/#invite=" + encodeURIComponent(inviteToken);
  }, { server, note });
}

async function activateBrowserAccount(
  page: import("@playwright/test").Page,
  inviteUrl: string,
  loginName: string,
  password: string,
  displayName: string,
): Promise<void> {
  await page.goto(inviteUrl);
  const form = page
    .locator("form")
    .filter({ has: page.getByLabel("Einladungscode") });
  await form.getByLabel("Anmeldename").fill(loginName);
  await form.getByLabel("Anzeigename").fill(displayName);
  await form.getByLabel("Neues Passwort", { exact: true }).fill(password);
  await form.getByLabel("Passwort wiederholen", { exact: true }).fill(password);
  await form
    .getByRole("button", { name: "Konto erstellen", exact: true })
    .click();
  await page.getByRole("button", { name: /Stats(Alpha|Beta).*Profil/ }).click();
  await expect(
    page.getByRole("heading", { name: displayName, exact: true }),
  ).toBeVisible();
}

async function openAccountStatistics(
  page: import("@playwright/test").Page,
): Promise<void> {
  await expect(page.getByTestId("setup-screen")).toBeVisible();
  await page.getByRole("button", { name: /Stats(Alpha|Beta).*Profil/ }).click();
  const statistics = page.locator("details.accountSegment").filter({
    has: page.getByText("Spielstatistik", { exact: true }),
  });
  if ((await statistics.getAttribute("open")) === null)
    await statistics.locator("summary").click();
  await expect(
    page.getByRole("region", { name: "Deine Matchstatistik" }),
  ).toBeVisible();
  await expect(
    page.getByText("Matchstatistik wird geladen …", { exact: true }),
  ).toBeHidden();
}

function statisticCard(page: import("@playwright/test").Page, label: string) {
  return page
    .locator(".accountStatisticsKpi")
    .filter({ has: page.getByText(label, { exact: true }) });
}

function breakdownCard(page: import("@playwright/test").Page, title: string) {
  return page
    .locator(".accountStatisticsBreakdown")
    .filter({ has: page.getByRole("heading", { name: title, exact: true }) });
}

async function forfeitAndReturnToStart(
  page: import("@playwright/test").Page,
): Promise<void> {
  await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
  await page
    .getByRole("alertdialog", { name: "Spiel aufgeben?" })
    .getByRole("button", { name: "Aufgeben", exact: true })
    .click();
  await expect(
    page.getByText(/Spiel aufgegeben|gewinnt/i).first(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Board ansehen", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Startbildschirm", exact: true })
    .click();
  await expect(page.getByTestId("setup-screen")).toBeVisible();
}

async function returnToStartAfterOpponentForfeit(
  page: import("@playwright/test").Page,
): Promise<void> {
  await expect(
    page.getByText(/Spiel aufgegeben|gewinnt/i).first(),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Board ansehen", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Startbildschirm", exact: true })
    .click();
  await expect(page.getByTestId("setup-screen")).toBeVisible();
}
