import { expect, test } from "@playwright/test";
import { stat } from "node:fs/promises";
import path from "node:path";
import names from "../../apps/web/i18n/standard-deck-names.json" with { type: "json" };
import messages from "../../apps/web/messages/de.json" with { type: "json" };
import deckCatalog from "../../data/decks/standard-deck-catalog-1.0.0.json" with { type: "json" };
import {
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID,
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
} from "../../packages/runtime-data/src/product-default-decks";
import {
  BASE_URL,
  createHumanVsAiGame,
  createHumanVsHumanLobby,
  expectActiveBoardBasics,
  expectNoCriticalLayoutOverflow,
  joinHumanVsHumanLobby,
  newContextPage,
  readyAndWaitForActive,
} from "./helpers/match-flow";
import { VIEWPORTS } from "./helpers/viewports";
import { mockDiagnosticAccount } from "./helpers/diagnostic-account";
import type { requestDeckProfile } from "../../apps/web/features/decks/deck-strategy-profile-request";

test.describe("V1.0.7 Browser-E2E und Visual QA", () => {
  test("Startseite und Deckeditor laden nur ihre Katalogdaten", async ({
    page,
  }) => {
    const switchRole = await mockDiagnosticAccount(page);
    await page.route("**/api/account/decks", (route) => {
      const request = route.request();
      if (request.method() === "GET")
        return route.fulfill({
          json: { decks: [], quota: { limit: 50, used: 0, remaining: 50 } },
        });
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
          deck: {
            cloudDeckId: deck.deckId,
            deckVersion: 1,
            deck,
            validationStatus: deck.validationStatus,
            createdAt: now,
            updatedAt: now,
          },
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
        json: {
          response: {
            schemaVersion: "ai007-deck-strategy-viewer-response-v1",
            taskId: "AI007",
            status: "unavailable",
            reason: "Diagnose-Testantwort",
          },
          firstBlood: {
            status: "unavailable",
            problems: ["diagnostic_fixture"],
          },
        } satisfies Awaited<ReturnType<typeof requestDeckProfile>>,
      });
    });
    const requests: string[] = [];
    // Check which resources are requested. Remounts and cache revalidation may
    // request the same presentation index again.
    page.on("request", (request) => {
      const { pathname, search } = new URL(request.url());
      if (pathname.startsWith("/api/cards/catalog"))
        requests.push(pathname + search);
    });
    const presentation = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname ===
          "/api/cards/catalog/presentation" && response.ok(),
    );
    await page.goto(BASE_URL);
    await presentation;
    await expect(page.getByTestId("setup-screen")).toBeVisible();
    await expect
      .poll(() => [...new Set(requests)])
      .toEqual(["/api/cards/catalog/presentation"]);

    const deckCatalog = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/cards/catalog/decks" &&
        response.ok(),
    );
    await page
      .getByRole("button", { name: "Decks", exact: true })
      .click();
    await deckCatalog;
    await page
      .getByRole("button", { name: "Neues Runner-Deck", exact: true })
      .click();
    await page.getByTestId("deck-library-filter-toggle").click();
    await page
      .getByPlaceholder("Titel, Regeltext, Typ, Subtyp")
      .fill("hosting capacity");
    const card = page.locator(".deckLibraryCard").filter({ hasText: "Afreet" });
    await expect(card).toContainText("hosting capacity");
    await card.click();
    await expect(page.locator(".deckBuilderPreview")).toContainText(
      "hosting capacity",
    );
    await page.getByRole("button", { name: "Neues Spiel", exact: true }).click();
    expect([...new Set(requests)]).toEqual([
      "/api/cards/catalog/presentation",
      "/api/cards/catalog/decks",
    ]);

    await page.getByRole("button", { name: "Katalog", exact: true }).click();
    await expect(page.locator(".catalogItem").first()).toBeVisible();
    expect(requests).toContain("/api/cards/catalog/presentation?view=browse");
    expect(profileRequests).toBe(0);

    await page
      .getByRole("button", { name: "Decks", exact: true })
      .click();
    await page
      .getByRole("button", { name: "KI-Deckprofil ausklappen" })
      .click();
    await expect(page.getByTestId("deck-strategy-profile")).toContainText(
      "Diagnose-Testantwort",
    );
    expect(profileRequests).toBe(1);
    await switchRole("user");
    await expect(page.locator(".playerIdentity")).toHaveAttribute(
      "title",
      "Test user",
    );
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
      await entry.getByRole("button", { name: "Partie fortsetzen" }).click();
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
    for (const text of [
      "Porträt ändern",
      "Konto",
      "Sicherheit",
      "Administration",
    ]) {
      await expect(
        summaries.filter({ hasText: new RegExp(`^${text}$`) }),
      ).toHaveCount(1);
    }
    await expect(open).toHaveCount(0);
    await summaries.filter({ hasText: "Konto" }).click();
    await summaries.filter({ hasText: "Sicherheit" }).press("Enter");
    await summaries.filter({ hasText: "Administration" }).click();
    await page.getByRole("button", { name: "Neues Spiel", exact: true }).click();
    await expect(summaries).toHaveCount(0);
    await profile.click();
    await expect(open).toHaveText(["Konto", "Sicherheit", "Administration"]);

    await summaries.filter({ hasText: "Sicherheit" }).click();
    await page.reload();
    await profile.click();
    await expect(open).toHaveText(["Konto", "Administration"]);

    await page
      .locator(".accountPanel")
      .getByRole("button", { name: "Abmelden", exact: true })
      .click();
    await expect(
      page.getByRole("button", { name: "Konto", exact: true }),
    ).toBeVisible();
    await loginStatisticsAdmin(page);
    await expect(open).toHaveCount(0);
  });

  test("Private Account-Matchstatistik zeigt Account-gegen-KI und zwei getrennte Accounts", async ({
    browser,
  }) => {
    const labels = messages.Account.statistics;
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
      const betaSections = beta.page.locator("details.accountSegment > summary");
      for (const text of [
        "Porträt ändern",
        "Konto",
        "Sicherheit",
      ]) {
        await expect(
          betaSections.filter({ hasText: new RegExp(`^${text}$`) }),
        ).toHaveCount(1);
      }
      await expect(
        betaSections.filter({ hasText: /^Administration$/ }),
      ).toHaveCount(0);
      await expect(beta.page.locator("details.accountSegment[open]")).toHaveCount(
        0,
      );

      await createHumanVsAiGame(alpha.page, "account-statistics-ai-e2e");
      await alpha.page
        .getByRole("button", { name: "Partie", exact: true })
        .click();
      await forfeitAndReturnToStart(alpha.page);
      await openAccountStatistics(alpha.page);
      await expect(
        statisticCard(alpha.page, labels.games).locator("strong"),
      ).toHaveText("1");
      await expect(
        breakdownCard(alpha.page, labels.againstAi).locator("strong"),
      ).toHaveText("1");
      await expect(
        alpha.page.getByText(labels.decidedByForfeit, { exact: true }),
      ).toBeVisible();

      const joinUrl = await createHumanVsHumanLobby(alpha.page, "runner");
      await joinHumanVsHumanLobby(beta.page, joinUrl);
      await readyAndWaitForActive(alpha.page, beta.page);
      await alpha.page
        .getByRole("button", { name: "Partie", exact: true })
        .click();
      await forfeitAndReturnToStart(alpha.page);
      await returnToStartAfterOpponentForfeit(beta.page);

      await openAccountStatistics(alpha.page);
      await expect(
        statisticCard(alpha.page, labels.games).locator("strong"),
      ).toHaveText("2");
      await expect(
        statisticCard(alpha.page, labels.losses).locator("strong"),
      ).toHaveText("2");
      await expect(
        breakdownCard(alpha.page, labels.againstAccount).locator("strong"),
      ).toHaveText("1");
      await expect(
        breakdownCard(alpha.page, labels.againstAi).locator("strong"),
      ).toHaveText("1");

      const opponent = alpha.page.locator(".accountStatisticsFilters").getByLabel(labels.opponent);
      await opponent.selectOption("ai");
      await expect(statisticCard(alpha.page, labels.games).locator("strong")).toHaveText("1");
      await expect(alpha.page.locator(".recentGamesList > li")).toHaveCount(1);
      await opponent.selectOption("all");
      await expect(alpha.page.locator(".recentGamesList > li")).toHaveCount(2);
      await openAccountStatistics(beta.page);
      await expect(
        statisticCard(beta.page, labels.games).locator("strong"),
      ).toHaveText("1");
      await expect(
        statisticCard(beta.page, labels.wins).locator("strong"),
      ).toHaveText("1");
      await expect(
        breakdownCard(beta.page, labels.againstAccount).locator("strong"),
      ).toHaveText("1");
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
        alpha.page.getByRole("button", { name: "Konto", exact: true }),
      ).toBeVisible();

      await guest.page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
      await guest.page
        .getByRole("button", { name: "Konto", exact: true })
        .click();
      await expect(
        guest.page.getByRole("region", { name: "Deine Spielstatistik" }),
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
    const status = page.getByRole("button", { name: /Partie und Meldungen öffnen/ });
    await status.click();
    const id = page.locator(".informationMatchId code");
    await expect(id).toHaveText(/\S+/);
    const matchId = await id.innerText();
    await page.keyboard.press("Escape");

    const nav = page.locator(".activeWorkspaceNav");
    const profile = nav.getByRole("button", { name: "Profil öffnen" });
    await expect(profile.locator(".playerPortrait")).toBeVisible();
    await profile.press("Enter");
    await expect(profile).toHaveAttribute("aria-current", "page");
    const panel = page.getByTestId("active-match-account");
    await expect(
      panel.getByRole("heading", { name: "StatsAlpha" }),
    ).toBeVisible();
    await expect(panel.getByText("Spielstatistik", { exact: true })).toHaveCount(0);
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
    await nav.getByRole("button", { name: "Meine Spiele öffnen" }).click();
    await page.locator(".personalStatistics summary").click();
    await expect(page.locator(".accountStatisticsPanel")).toBeVisible();
    await profile.click();
    await expect(panel.locator(".accountStatisticsPanel")).toHaveCount(0);
    await nav.getByRole("button", { name: "Zurück zum aktiven Spiel" }).click();
    await page.setViewportSize(VIEWPORTS.desktop);
    await expect(page.getByTestId("active-board")).toBeVisible();
    await status.click();
    await expect(id).toHaveText(matchId);
    await page.keyboard.press("Escape");
    await expect(page.getByTestId("server-run-action").first()).toBeEnabled();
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
  await page.getByRole("button", { name: "Konto", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Anmeldename", exact: true })
    .fill("stats_alpha");
  await page
    .getByLabel("Passwort", { exact: true })
    .fill("Statistik Browser Alpha 2026!");
  await page.getByRole("button", { name: "Anmelden", exact: true }).click();
  await expect(page.locator('.entryTabs [aria-current="page"]')).toHaveText("Spiele finden");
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
  await page.getByRole("button", { name: "Meine Spiele", exact: true }).click();
  const statistics = page.locator("details.personalStatistics");
  if ((await statistics.getAttribute("open")) === null)
    await statistics.locator("summary").click();
  await expect(
    page.getByRole("region", { name: "Deine Spielstatistik" }),
  ).toBeVisible();
  await expect(
    page.getByText("Spielstatistik wird geladen …", { exact: true }),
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
    .getByRole("button", { name: "Spielfeld ansehen", exact: true })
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
    .getByRole("button", { name: "Spielfeld ansehen", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Startbildschirm", exact: true })
    .click();
  await expect(page.getByTestId("setup-screen")).toBeVisible();
}
