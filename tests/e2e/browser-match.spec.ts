import { expect, test, type Page, type WebSocketRoute } from "@playwright/test";
import type { ApiCreateMatchResponse } from "../../packages/shared/src/index";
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
  hiddenCorpInstallations,
  installFirstCorpCard,
  joinHumanVsHumanLobby,
  newContextPage,
  openApp,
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
import { AI_PACING_MODE_STORAGE_KEY } from "../../apps/web/lib/storage-keys";

function standardDeckName(snapshotId: string): string {
  const deck = deckCatalog.decks.find(
    (entry) =>
      `standard_${entry.standardDeckId}_${entry.version}` === snapshotId,
  );
  if (!deck) throw new Error(`Missing browser test deck for ${snapshotId}`);
  return names[deck.standardDeckId as keyof typeof names].de;
}

const runnerDeckName = standardDeckName(PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID);
const corpDeckName = standardDeckName(PRODUCT_DEFAULT_CORP_SNAPSHOT_ID);

async function openInformation(page: Page) {
  await page.getByRole("button", { name: /Partie und Meldungen öffnen/ }).click();
  const dialog = page.getByRole("dialog", { name: "Partie und Meldungen" });
  await expect(dialog).toBeVisible();
  return dialog;
}

// No account and no shared state: each test opens its own guest contexts.
test.describe("Spielablauf im Browser", () => {
  test("Zufälliges KI-Deck bleibt in Spielerleiste, Startmeldung und Details verborgen", async ({
    page,
  }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await openApp(page);
    const advanced = page.getByTestId("advanced-match-options");
    const hideDeck = advanced.getByRole("checkbox", {
      name: "Name und Symbol des gegnerischen Decks ausblenden",
    });
    await advanced.locator("summary").click();
    await expect(hideDeck).toHaveCount(0);
    await page.getByTestId("play-mode-ai-vs-ai").click();
    await expect(hideDeck).toHaveCount(0);
    await page.getByTestId("play-mode-human-vs-ai").click();
    await expect(hideDeck).not.toBeChecked();
    await page.getByLabel("Deine Seite").selectOption("runner");
    await advanced.getByLabel("Seed").fill("hidden-deck-e2e");
    await advanced
      .getByLabel("Computer-Decks", { exact: true })
      .selectOption("seeded_random");
    await hideDeck.check();
    const created = page.waitForResponse(
      (response) =>
        response.url().endsWith("/api/matches") &&
        response.request().method() === "POST",
    );
    await page.getByTestId("create-match").click();
    const response = await created;
    expect(response.status()).toBe(201);
    const { deckIcons, playerView }: ApiCreateMatchResponse =
      await response.json();
    expect(deckIcons).toEqual({ runner: expect.any(String) });
    expect(playerView?.deckMetadata?.opponent).not.toHaveProperty("deckName");
    expect(playerView).not.toHaveProperty("aiOpponentStandardDeckId");
    await expect(page.getByTestId("active-game")).toBeVisible();
    const opponent = page.locator(".sideStatusPanel.side-corp");
    await expect(opponent.locator(".aiPortrait")).toBeVisible();
    await expect(opponent.locator("[data-deck-icon]")).toHaveCount(0);
    await expect(
      page.locator(".sideStatusPanel.side-runner").getByRole("img", {
        name: runnerDeckName,
      }),
    ).toBeVisible();
    const details = await openInformation(page);
    await expect(details.locator(".informationPlayer.side-runner")).toContainText(runnerDeckName);
    await expect(details.locator(".informationPlayer.side-corp span")).toHaveCount(0);
    await details.getByRole("button", {name: "Meldungen", exact: true}).click();
    await expect(details.locator(".noticeHistoryText")).toHaveText(["Spiel begonnen."]);
  });

  test("Deckfehler bleibt im Verlauf und erhält nach erneutem Laden einen übersetzten Abschluss", async ({ page }) => {
    let available = false;
    await page.route("**/api/decks/library", route => available
      ? route.fulfill({ json: { decks: [] } })
      : route.fulfill({ status: 503, json: { error: { message: "unavailable" } } }));
    await openApp(page);
    await page.getByRole("button", { name: "Decks", exact: true }).click();
    const notice = page.locator(".informationNotice.error");
    await notice.getByRole("button", { name: "Meldung einklappen" }).click();
    await page.getByRole("button", { name: "Neues Spiel", exact: true }).click();
    await expect(notice).toHaveCount(0);
    await page.getByRole("button", { name: /Meldungen öffnen/ }).click();
    const dialog = page.getByRole("dialog", { name: "Partie und Meldungen" });
    await expect(dialog.getByText("Offen", { exact: true })).toBeVisible();
    available = true;
    await dialog.getByRole("button", { name: "Erneut laden" }).click();
    await expect(dialog.getByText("Decks geladen.", { exact: true })).toBeVisible();
    await expect(dialog.locator(".informationProblemState")).toHaveText(/Behoben am/);
    await expect(dialog.getByRole("button", { name: "Erneut laden" })).toHaveCount(0);
  });

  test("Partie behält beim Neuladen die Startmeldung ohne falschen Ausfall", async ({ page }) => {
    await openApp(page);
    await page.getByTestId("play-mode-human-vs-ai").click();
    await page.getByTestId("create-match").click();
    await expect(page.getByTestId("active-game")).toBeVisible();
    const initial = await openInformation(page);
    const id = await initial.locator(".informationMatchId code").innerText();
    await page.setViewportSize({width: 320, height: 720});
    const row = initial.locator(".informationMatchId");
    await expect(row.locator("code")).toBeInViewport({ratio: 1});
    expect(await row.evaluate(element => element.scrollWidth <= element.clientWidth)).toBe(true);
    await page.keyboard.press("Escape");
    await Promise.all([
      page.waitForEvent("load"),
      page.evaluate(() => window.location.reload()),
    ]);
    await expect(page.getByRole("button", { name: /Verbunden.*Partie und Meldungen öffnen/ })).toBeVisible();
    const dialog = await openInformation(page);
    await expect(dialog.locator(".informationMatchId code")).toHaveText(id);
    await dialog.getByRole("button", { name: "Meldungen", exact: true }).click();
    await expect(dialog.locator(".noticeHistoryText")).toHaveText(["Spiel begonnen."]);
  });

  test("Verbindungswarnung bleibt bis zur bewussten Wiederverbindung bedienbar", async ({ page }) => {
    const connections: WebSocketRoute[] = [];
    await page.routeWebSocket(/\/ws(?:\?|$)/, socket => {
      connections.push(socket);
      socket.connectToServer();
    });
    await openApp(page);
    await page.getByTestId("play-mode-human-vs-ai").click();
    await page.getByTestId("create-match").click();
    await expect(page.getByRole("button", { name: /Verbunden.*Partie und Meldungen öffnen/ })).toBeVisible();
    const surface = page.locator(".informationCompactSlot");
    await expect(surface).toHaveCount(0);
    await connections[0]!.close({code: 1011});
    await expect(surface.getByRole("alert")).toBeVisible();
    await page.setViewportSize({width: 320, height: 720});
    await expect(surface.getByRole("alert")).toBeInViewport({ratio: 1});
    await surface.getByRole("button", {name: "Meldung einklappen"}).click();
    await expect(surface.getByRole("button", {name: "Wieder verbinden"})).toHaveCount(0);
    await surface.getByRole("button", {name: "Meldung ausklappen"}).click();
    await surface.getByRole("button", {name: "Meldungen"}).click();
    const history = page.getByRole("dialog", {name: "Partie und Meldungen"});
    await expect(history.getByText("Offen", {exact: true})).toBeVisible();
    await page.keyboard.press("Escape");
    expect(connections).toHaveLength(1);
    await surface.getByRole("button", {name: "Wieder verbinden"}).click();
    await expect(surface.getByRole("status")).toContainText("Wiederverbindung abgeschlossen");
    await expect(surface.getByRole("button", {name: "Wieder verbinden"})).toHaveCount(0);
    await expect(surface).toHaveCount(0);
    expect(connections).toHaveLength(2);
  });

  test("Spieleruhr gegen die KI pausiert im Hintergrund und läuft sichtbar weiter", async ({
    page,
  }) => {
    await createHumanVsAiGame(page, "player-clock-visibility");
    const clock = page.locator(".handValues").getByTestId("player-clock");
    const runnerTime = clock.locator(
      ".playerClockSide.runner .playerClockValue",
    );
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
    await page.waitForTimeout(2_000);
    await expect(runnerTime).toHaveText(pausedRunnerTime);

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
    const details = await openInformation(page);
    await expect(details.locator(".informationPlayer.side-runner")).toContainText(runnerDeckName);
    await expect(details.locator(".informationPlayer.side-corp")).toContainText(corpDeckName);
    await details.getByRole("button", {name: "Schließen"}).click();
    await expect(page.getByTestId("server-run-action").first()).toBeVisible();
    await expect(page.getByTestId("server-run-action").first()).toHaveAttribute(
      "aria-label",
      /Run auf .+ starten/,
    );
    await page.getByRole("button", { name: "Optionen öffnen" }).click();
    await expect(page.locator(".aiPacingSelector button")).toHaveText([
      "Mit Pausen",
      "Schnell",
    ]);
    await page
      .getByRole("button", { name: "Zurück zum aktiven Spiel" })
      .click();
    const hold = page.locator(".turnDecisionHeader .priorityHoldToggle");
    await hold.click();
    await expect(hold).toHaveAttribute("data-window-hold-mode", "normal");
    await expect(hold).toHaveAttribute("aria-disabled", "false");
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
    const step = page.getByRole("button", { name: "Bot fortsetzen" });
    await expect(step).toBeEnabled();
    await expect(page.getByTestId("ai-pacing")).toHaveCount(0);
    await expect(page.getByTestId("ai-advance")).toHaveCount(1);
    const floating = page.getByTestId("floating-legal-actions");
    await expect(floating.getByTestId("ai-advance")).toBeVisible();
    await floating
      .getByRole("button", { name: "Aktionsfenster andocken" })
      .click();
    const dock = page.locator(".actionDock");
    await expect(dock.getByTestId("ai-advance")).toBeVisible();
    await expect(dock).not.toContainText("Keine Aktion in diesem Fenster");
    await page.setViewportSize(VIEWPORTS.narrow);
    const phone = page.locator(".phoneBoardBar");
    await expect(phone.getByTestId("ai-advance")).toBeVisible();
    await expect(phone.locator(".phoneDecision")).toBeHidden();
    await expect(page.getByTestId("ai-advance")).toHaveCount(1);
    await step.click();
    await page.setViewportSize(VIEWPORTS.desktop);
    await expect(
      page.locator('[data-testid="opponent-cue"].actor-corp'),
    ).toBeVisible();

    await expect(page.getByTestId("opponent-cue")).toBeHidden();
    await expect(step).toBeEnabled();
    await exerciseCardDisplayModes(page);
    await expectNoCriticalLayoutOverflow(page);
    await expectNoDomOrLocalStorageLeaks(page);
    expectNoServerPayloadLeaks(frames);
    await expectRecentSessionsAreSanitized(page);
    await saveFlowScreenshot(page, testInfo, "desktop-human-vs-ai-active");
  });

  test("Bot gegen Bot behält den gespeicherten Einzelschritt und die Simulationssteuerung", async ({
    page,
  }) => {
    await page.setViewportSize(VIEWPORTS.desktop);
    await page.addInitScript(
      (key) => localStorage.setItem(key, "manual"),
      AI_PACING_MODE_STORAGE_KEY,
    );
    await openApp(page);
    await page.getByTestId("play-mode-ai-vs-ai").click();
    await page.getByTestId("create-match").click();
    const simulation = page.getByTestId("ai-pacing");
    await expect(simulation.getByRole("button", { name: "Pause" })).toHaveClass(
      /active/,
    );
    for (const name of ["Einzelschritt", "Weiter", "Schnell"]) {
      await expect(
        simulation.getByRole("button", { name, exact: true }),
      ).toBeEnabled();
    }
    await page.getByRole("button", { name: "Optionen öffnen" }).click();
    const tempo = page.locator(".aiPacingSelector");
    await expect(tempo.locator("button")).toHaveText([
      "Einzelschritt",
      "Mit Pausen",
      "Schnell",
    ]);
    await expect(tempo.locator("button.active")).toHaveText("Einzelschritt");
  });

  for (const level of ["normal", "reinforced", "off"] as const) {
    const manual = level !== "off";
    const mode = manual ? "Schnell mit Fensterhalt " + level : "Automatik";
    test(`Bot überlegt nur bei ausstehendem Schritt – ${mode}`, async ({
      page,
    }) => {
      let hold = false;
      const requests: Array<{ mode: string; release(): void }> = [];
      await page.routeWebSocket("**/ws", (client) => {
        const server = client.connectToServer();
        client.onMessage((frame) => {
          if (hold && JSON.parse(String(frame)).type === "advance_ai") {
            requests.push({
              mode: JSON.parse(String(frame)).payload.mode,
              release: () => server.send(frame),
            });
          } else server.send(frame);
        });
      });
      await page.setViewportSize(VIEWPORTS.desktop);
      await page.addInitScript(
        (key) => localStorage.setItem(key, "manual"),
        AI_PACING_MODE_STORAGE_KEY,
      );
      await createHumanVsAiGame(page, "v1-0-7-ai-desktop");
      await page.getByRole("button", { name: "Optionen öffnen" }).click();
      const tempo = page.locator(".aiPacingSelector");
      await expect(tempo.locator("button.active")).toHaveText("Mit Pausen");
      await expect(tempo.locator("button")).toHaveCount(2);
      if (manual) await tempo.getByText("Schnell").click();
      await page
        .getByRole("button", { name: "Zurück zum aktiven Spiel" })
        .click();
      if (manual) {
        const toggle = page.locator(".turnDecisionHeader .priorityHoldToggle");
        await toggle.click();
        if (level === "reinforced") await toggle.click();
        await expect(toggle).toHaveAttribute("data-window-hold-mode", level);
        await expect(toggle).toHaveAttribute("aria-disabled", "false");
      }
      hold = true;
      const thinking = page.getByTestId("ai-thinking");
      const advance = page.getByTestId("ai-advance");
      const status = page.getByTestId("turn-decision-status");
      await page
        .locator('[data-testid="action-button"][data-action-type="end_turn"]')
        .first()
        .click();
      if (level === "reinforced") {
        await expect(status).toContainText("Abschluss bestätigen");
        await page
          .getByRole("button", { name: "Zug beenden", exact: true })
          .click();
      }
      await expect(status).toContainText("Bot ist dran");
      if (manual) {
        await expect(advance).toBeEnabled();
        await expect(thinking).toHaveCount(0);
        await advance.evaluate((button: HTMLButtonElement) => {
          button.click();
          button.click();
        });
      }
      await expect.poll(() => requests.length).toBe(1);
      const floating = page.getByTestId("floating-legal-actions");
      await expect(floating.getByTestId("ai-thinking")).toHaveText(
        "Bot überlegt …",
      );
      await expect(advance).toHaveCount(0);
      await floating
        .getByRole("button", { name: "Aktionsfenster andocken" })
        .click();
      await expect(
        page.locator(".actionDock").getByTestId("ai-thinking"),
      ).toBeVisible();
      await page.setViewportSize(VIEWPORTS.narrow);
      await expect(
        page.locator(".phoneBoardBar").getByTestId("ai-thinking"),
      ).toBeVisible();
      await expect(thinking).toHaveCount(1);
      await expect(advance).toHaveCount(0);
      expect(requests).toHaveLength(1);
      hold = false;
      expect(requests[0]!.mode).toBe("single_step");
      requests[0]!.release();
      await expect(status).not.toContainText("Pflichtziehen");
      await expect(thinking).toHaveCount(0);
      if (manual) {
        await expect(status).toContainText("Bot ist dran");
        await expect(advance).toHaveText("Bot fortsetzen");
        hold = true;
        const toggle = page.locator(".turnDecisionHeader .priorityHoldToggle");
        if (level === "normal") await toggle.click();
        await toggle.click();
        await expect(toggle).toHaveAttribute("data-window-hold-mode", "off");
        await expect.poll(() => requests.length).toBe(2);
        expect(requests[1]!.mode).toBe("until_human");
        hold = false;
        requests[1]!.release();
      }
    });
  }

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
          [
            "state_update",
            "state_update_delta",
            "state_update_view_delta_v1",
          ].includes(JSON.parse(String(frame)).type)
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
          cue
            .locator(".floatingCueMessage")
            .evaluate((element) => Number(getComputedStyle(element).opacity)),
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
      for (const [page, own, other] of [
        [host.page, "runner", "corp"],
        [joiner.page, "corp", "runner"],
      ] as const) {
        await expect(
          page.locator(`.sideStatusPanel.side-${own} [data-deck-icon]`),
        ).toBeVisible();
        await expect(
          page.locator(`.sideStatusPanel.side-${other} [data-deck-icon]`),
        ).toHaveCount(0);
      }
      for (const [page, own, other, ownName, hiddenName] of [
        [host.page, "runner", "corp", runnerDeckName, corpDeckName],
        [joiner.page, "corp", "runner", corpDeckName, runnerDeckName],
      ] as const) {
        const details = await openInformation(page);
        await expect(details.locator(".informationPlayer.side-" + own)).toContainText(ownName);
        await expect(details.locator(".informationPlayer.side-" + other + " span")).toHaveCount(0);
        await expect(details).not.toContainText(hiddenName);
        await page.keyboard.press("Escape");
      }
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
    await page.getByRole("button", { name: "Spielfeld ansehen" }).click();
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
      result.getByRole("button", { name: "Spielfeld ansehen" }),
    ).toBeVisible();
    await result.getByRole("button", { name: "Deckleistung" }).click();
    await expect(page.getByRole("button", { name: "Deckleistung schließen" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(result.getByRole("button", { name: "Deckleistung" })).toBeFocused();
    await page.keyboard.press("Escape");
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
      const series = page.getByRole("alertdialog").getByRole("button", {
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
      await expect(result).toContainText(
        "endet die Matchserie ohne Gesamtsieger",
      );
      await expect(result).not.toContainText("Dein Gegenüber wartet");
      await expect(
        result.getByRole("button", { name: "Nächstes Serienspiel" }),
      ).toBeVisible();
      await joiner.page.goto(BASE_URL);
      await expect(lobby).toContainText("gewinnst du die Matchserie");
      await expect(
        lobby.getByRole("button", { name: "Matchserie aufgeben" }),
      ).toBeVisible();
      await expect(result).toContainText("Dein Gegenüber wartet");
      await expect(result).not.toContainText(
        "endet die Matchserie ohne Gesamtsieger",
      );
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
    await page
      .getByTestId("floating-legal-actions")
      .getByRole("button", { name: "Aktionsfenster andocken" })
      .click();
    const runAction = page.getByTestId("server-run-action").first();
    const targetId = await runAction.getAttribute("data-server-id");
    const target = page.locator(
      `[data-testid="server"][data-server-id="${targetId}"]`,
    );
    const targetLabel = await target
      .locator(".fortName, .serverContextButton:not(.fortHeader)")
      .first()
      .textContent();
    await runAction.evaluate((button) =>
      button.scrollIntoView({ block: "center" }),
    );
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
    const botName = page.locator(".playerBar .aiPortrait + bdi:visible");
    await expect(botName).toBeVisible();
    expect(
      await botName.evaluate((name) => name.scrollWidth <= name.clientWidth),
    ).toBe(true);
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
    const log = page
      .locator(".phoneBoardBar")
      .getByRole("button", { name: "Chronik", exact: true });
    await log.click();
    await exerciseCardDisplayModes(page);
    await log.click();
    const runAction = page.getByTestId("server-run-action").first();
    const targetId = await runAction.getAttribute("data-server-id");
    const target = page.locator(
      `[data-testid="server"][data-server-id="${targetId}"]`,
    );
    const targetLabel = await target
      .locator(".fortName, .serverContextButton:not(.fortHeader)")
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

      const installed = hiddenCorpInstallations(runner.page);
      await expect(installed).toHaveCount(0);
      const hiddenTitle = await installFirstCorpCard(corp.page);
      await expect(installed).toBeVisible();
      await expect(installed).toContainText("Verdeckte Karte");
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
});
