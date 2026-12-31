import { expect, test, type Page, type TestInfo } from "@playwright/test";

import {
  createHumanVsHumanLobby,
  createHumanVsHumanSeriesLobby,
  exerciseCardDisplayModes,
  hiddenCorpInstallations,
  installFirstCorpCard,
  joinHumanVsHumanLobby,
  readyAndWaitForActive,
  saveFlowScreenshot,
  waitForActiveAndResolveSetup,
} from "./helpers/match-flow";
import {
  captureServerFrames,
  expectNoDomOrLocalStorageLeaks,
  expectNoServerPayloadLeaks,
  expectRecentSessionsAreSanitized,
} from "./helpers/leak-scan";
import {
  launchMultiplayerBrowserPair,
  type MultiplayerBrowserPair,
} from "./helpers/multiplayer-browser-pair";

test.describe("Zwei-Browser-Multiplayer", () => {
  test("synchronisiert Lobbychat, Aktion, akzeptierte Zurücknahme, Hidden Info und Reconnect", async ({}, testInfo) => {
    const pair = await launchMultiplayerBrowserPair();
    const hostFrames = captureServerFrames(pair.host);
    const joinerFrames = captureServerFrames(pair.joiner);
    const browserErrors = captureBrowserErrors(pair);
    try {
      const joinUrl = await createHumanVsHumanLobby(pair.host, "runner");
      await joinHumanVsHumanLobby(pair.joiner, joinUrl);

      await sendLobbyChat(pair.host, "Host bereit");
      await expect(pair.joiner.locator(".lobbyChatMessages")).toContainText(
        "Host bereit",
      );
      await sendLobbyChat(pair.joiner, "Joiner bereit");
      await expect(pair.host.locator(".lobbyChatMessages")).toContainText(
        "Joiner bereit",
      );

      await readyAndWaitForActive(pair.host, pair.joiner);
      // Mandatory draw is advanced by the UI; the first voluntary action is
      // the stable boundary for synchronisation and undo.
      const beforeCredits = Number(await pair.joiner
        .locator(".sideStatusPanel.side-corp")
        .getByTestId("credit-badge").locator(".statValue").innerText());
      await expectCredits(pair.host, "corp", beforeCredits);
      await clickAction(pair.joiner, "gain_credit");
      await expectCredits(pair.joiner, "corp", beforeCredits + 1);
      await expectCredits(pair.host, "corp", beforeCredits + 1);

      await pair.joiner
        .getByRole("button", { name: "Zurücknahme anfragen", exact: true })
        .first()
        .click();
      await pair.joiner
        .getByTestId("undo-panel")
        .getByRole("button", { name: "Zurücknahme anfragen", exact: true })
        .click();
      await expect(pair.host.getByTestId("undo-panel")).toContainText(
        /Zustimmen|Ablehnen/,
      );
      await pair.host
        .getByTestId("undo-panel")
        .getByRole("button", { name: "Zustimmen", exact: true })
        .click();
      await expectCredits(pair.joiner, "corp", beforeCredits);
      await expectCredits(pair.host, "corp", beforeCredits);

      const installed = hiddenCorpInstallations(pair.host);
      await expect(installed).toHaveCount(0);
      const hiddenTitle = await installFirstCorpCard(pair.joiner);
      await expect(installed).toBeVisible();
      await expectNoDomOrLocalStorageLeaks(pair.host, [hiddenTitle]);

      await pair.host.reload();
      await expect(pair.host.getByTestId("active-game")).toBeVisible({
        timeout: 20_000,
      });
      await expect(installed).toBeVisible();
      await expectNoDomOrLocalStorageLeaks(pair.host, [hiddenTitle]);
      await exerciseCardDisplayModes(pair.host);
      await expectNoDomOrLocalStorageLeaks(pair.joiner);
      expectNoServerPayloadLeaks(hostFrames);
      expectNoServerPayloadLeaks(joinerFrames);
      await expectRecentSessionsAreSanitized(pair.host);
      await expectRecentSessionsAreSanitized(pair.joiner);
      expect(browserErrors).toEqual([]);

      await attachBrowserPair(testInfo, pair);
      await saveFlowScreenshot(
        pair.host,
        testInfo,
        "two-browser-host-reconnected-hidden-info",
      );
      await saveFlowScreenshot(
        pair.joiner,
        testInfo,
        "two-browser-joiner-after-undo",
      );
    } finally {
      await pair.close();
    }
  });

  test("setzt eine Zwei-Spiele-Matchserie nach Reload und vom Startbildschirm fort", async ({}, testInfo) => {
    const pair = await launchMultiplayerBrowserPair();
    const browserErrors = captureBrowserErrors(pair);
    try {
      const firstJoinUrl = await createHumanVsHumanSeriesLobby(
        pair.host,
        "runner",
      );
      await joinHumanVsHumanLobby(pair.joiner, firstJoinUrl);
      await readyAndWaitForActive(pair.host, pair.joiner);
      await expectOwnSide(pair.host, "runner");
      await expectOwnSide(pair.joiner, "corp");

      await forfeit(pair.host, 1);
      await expect(
        pair.host
          .getByRole("dialog")
          .getByRole("region", { name: "Spiel 1 von 2 · Matchpunkte" }),
      ).toBeVisible();
      await pair.host.reload();
      await expect(
        pair.host
          .getByRole("dialog")
          .getByRole("region", { name: "Spiel 1 von 2 · Matchpunkte" }),
      ).toBeVisible();
      await pair.host.getByRole("button", { name: "Spielfeld ansehen" }).click();
      await pair.host.getByRole("button", { name: "Startbildschirm" }).click();
      await pair.host
        .getByRole("region", { name: "Gespeicherte Partie fortsetzen" })
        .getByRole("button", { name: "Fortsetzen", exact: true })
        .click();
      await expect(
        pair.host.getByRole("button", { name: "Matchserie fortsetzen" }),
      ).toBeVisible();
      const nextGame = (page: Page) =>
        page
          .getByRole("dialog")
          .getByRole("button", { name: "Nächstes Serienspiel", exact: true });
      const created = pair.host.waitForResponse((response) =>
        response.url().endsWith("/series-next"),
      );
      await nextGame(pair.host).click();
      await expect(pair.host.getByTestId("start-lobby")).toBeVisible({
        timeout: 20_000,
      });
      const { matchId } = await (await created).json();
      expect(matchId).toBeTruthy();
      expect(matchId).not.toBe(new URL(firstJoinUrl).searchParams.get("matchId"));

      await nextGame(pair.joiner).click();
      await waitForActiveAndResolveSetup(pair.host, pair.joiner);
      await expectOwnSide(pair.host, "corp");
      await expectOwnSide(pair.joiner, "runner");

      await forfeit(pair.joiner, 2);
      const finalResult = pair.host.getByRole("dialog");
      await expect(
        finalResult.getByRole("region", {
          name: "Spiel 2 von 2 · Matchpunkte",
        }),
      ).toBeVisible();
      await expect(finalResult).toContainText(/Matchserie|Endergebnis/);
      await expect(
        pair.host.getByRole("button", {
          name: "Nächstes Serienspiel",
          exact: true,
        }),
      ).toHaveCount(0);
      expect(browserErrors).toEqual([]);

      await attachBrowserPair(testInfo, pair);
      await saveFlowScreenshot(
        pair.host,
        testInfo,
        "two-browser-series-finished",
      );

      const finishedMatchStillStored = await pair.host.evaluate(() => {
        const recentSessionsKey = "netgrid.recentSessions";
        const hasStoredSession =
          window.sessionStorage.getItem("netgrid-mvp-0-3-session") !== null ||
          window.localStorage.getItem("netgrid.recovery.v1") !== null ||
          window.localStorage.getItem(recentSessionsKey) !== null;
        window.localStorage.setItem(
          recentSessionsKey,
          JSON.stringify([
            {
              matchId: "other-recent-match",
              side: "runner",
              displayName: "Host",
              matchStatus: "active",
              savedAt: new Date().toISOString(),
            },
          ]),
        );
        return hasStoredSession;
      });
      expect(finishedMatchStillStored).toBe(false);
      await finalResult
        .getByRole("button", { name: "Zurück zum Startbildschirm", exact: true })
        .click();
      await expect(pair.host.getByTestId("create-match")).toBeVisible();
      await expect(
        pair.host.getByRole("button", { name: "Fortsetzen", exact: true }),
      ).toBeVisible();

      await pair.joiner.getByRole("button", { name: "Spielfeld ansehen" }).click();
      await pair.joiner.getByRole("button", { name: "Startbildschirm" }).click();
      await expect(pair.joiner.getByTestId("create-match")).toBeVisible();

      await pair.host.reload();
      await expect(pair.host.getByTestId("create-match")).toBeVisible();
    } finally {
      await pair.close();
    }
  });

  test("überträgt den freigegebenen Classic-/Proteus-Deckpool an den Joiner", async () => {
    const pair = await launchMultiplayerBrowserPair();
    try {
      const joinUrl = await createHumanVsHumanSeriesLobby(
        pair.host,
        "runner",
        "originalset_classic_proteus",
      );
      await joinHumanVsHumanLobby(pair.joiner, joinUrl, {
        expectedRunnerDeckOption: /Proteus-Runner/,
      });
    } finally {
      await pair.close();
    }
  });
});

async function sendLobbyChat(page: Page, message: string): Promise<void> {
  const input = page.locator(".lobbyChatInput input");
  await input.fill(message);
  await input.press("Enter");
  await expect(input).toHaveValue("");
}

async function clickAction(page: Page, actionType: string): Promise<void> {
  const action = page
    .locator(`[data-testid="action-button"][data-action-type="${actionType}"]`)
    .first();
  await expect(action).toBeVisible();
  await action.click();
}

async function expectCredits(
  page: Page,
  side: "runner" | "corp",
  credits: number,
): Promise<void> {
  await expect(
    page
      .locator(`.sideStatusPanel.side-${side}`)
      .getByTestId("credit-badge")
      .locator(".statValue"),
  ).toHaveText(String(credits));
}

async function expectOwnSide(
  page: Page,
  side: "runner" | "corp",
): Promise<void> {
  await expect(
    page.locator(`.sideStatusPanel.side-${side}`).getByRole("heading"),
  ).toContainText(`Du · ${side === "corp" ? "Korp" : "Runner"}`);
}

async function forfeit(page: Page, game: 1 | 2): Promise<void> {
  await page.getByRole("button", { name: "Aufgeben", exact: true }).click();
  await page
    .getByRole("alertdialog", { name: `Spiel ${game} von 2 aufgeben?` })
    .getByRole("button", { name: "Aktuelles Spiel aufgeben", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "Das Spiel wurde durch Aufgabe beendet.",
  );
}

function captureBrowserErrors(pair: MultiplayerBrowserPair): string[] {
  const errors: string[] = [];
  for (const [label, page] of [
    ["host", pair.host],
    ["joiner", pair.joiner],
  ] as const) {
    page.on("pageerror", (error) => errors.push(`${label}: ${error.message}`));
    page.on("response", (response) => {
      if (response.status() >= 500) {
        errors.push(`${label}: HTTP ${response.status()} ${response.url()}`);
      }
    });
    page.on("console", (message) => {
      if (
        message.type() === "error" &&
        !message.text().startsWith("Failed to load resource:")
      ) {
        errors.push(`${label}: ${message.text()}`);
      }
    });
  }
  return errors;
}

async function attachBrowserPair(
  testInfo: TestInfo,
  pair: MultiplayerBrowserPair,
): Promise<void> {
  await testInfo.attach("browser-pair", {
    body: Buffer.from(
      JSON.stringify({
        host: pair.hostChannel,
        joiner: pair.joinerChannel,
      }),
    ),
    contentType: "application/json",
  });
}
