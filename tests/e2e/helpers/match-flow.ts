import {
  expect,
  type Browser,
  type BrowserContext,
  type Locator,
  type Page,
  type TestInfo,
} from "@playwright/test";
import { VIEWPORTS, type ViewportName } from "./viewports";
import {
  PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID as E2E_RUNNER_SNAPSHOT_ID,
  PRODUCT_DEFAULT_CORP_SNAPSHOT_ID as E2E_CORP_SNAPSHOT_ID,
} from "../../../packages/runtime-data/src/product-default-decks";

export const BASE_URL =
  process.env.PLAYWRIGHT_BASE_URL ?? "http://127.0.0.1:3100";
const MATCH_START_SETTINGS_STORAGE_KEY = "netgrid.matchStartSettings.v1";

export async function newContextPage(
  browser: Browser,
  viewport: ViewportName,
): Promise<{ context: BrowserContext; page: Page }> {
  const context = await browser.newContext({ viewport: VIEWPORTS[viewport] });
  const page = await context.newPage();
  return { context, page };
}

export async function openApp(page: Page): Promise<void> {
  await installE2eMatchStartSettings(page);
  await page.goto(BASE_URL, { waitUntil: "domcontentloaded" });
  await expect(page.getByTestId("setup-screen")).toBeVisible();
  if (await hasAccountSession(page)) {
    // Restoring an account replaces the guest start screen and resets its tab.
    await expect(page.locator(".entryTabs .playerIdentity")).toBeVisible();
    await page.getByRole("button", { name: "Neues Spiel", exact: true }).click();
    await expect(page.getByTestId("match-start-account-name")).toBeVisible();
  }
  await waitForMatchStartPreferences(page);
}

export async function waitForMatchStartPreferences(page: Page): Promise<void> {
  // Guest settings also hydrate asynchronously and can overwrite an early selection.
  await expect(page.locator(".matchStartConsole")).toHaveAttribute(
    "aria-busy",
    "false",
  );
}

export async function createHumanVsAiGame(
  page: Page,
  seed: string,
  side: "runner" | "corp" = "runner",
  replaySharing?: "view" | "download",
): Promise<void> {
  await openApp(page);
  await page.getByTestId("play-mode-human-vs-ai").click();
  await page.getByLabel("Deine Seite").selectOption(side);
  await selectE2eDecks(
    page,
    "Runner-Deck für dieses Spiel",
    "Korp-Deck für dieses Spiel",
  );
  const advancedOptions = page.getByTestId("advanced-match-options");
  if ((await advancedOptions.getAttribute("open")) === null)
    await advancedOptions.locator("summary").click();
  await expect(advancedOptions).toHaveAttribute("open", "");
  if (replaySharing)
    await advancedOptions.getByLabel("Replay für andere").selectOption(replaySharing);
  await page.getByLabel("Seed").fill(seed);
  await page.getByLabel("Computer-Decks", { exact: true }).selectOption("fixed");
  await page.getByTestId("create-match").click();
  await expect(page.getByTestId("active-game")).toBeVisible({
    timeout: 20_000,
  });
  await resolveSetupChoices(page);
  await advanceAiUntilHumanTurn(page);
}

export async function createHumanVsHumanLobby(
  page: Page,
  side: "runner" | "corp" | "random" = "runner",
  options: {
    visibility?: "private" | "public";
    playerClock?: boolean;
    hostName?: string;
  } = {},
): Promise<string> {
  return createHumanVsHumanLobbyWithOptions(page, {
    side,
    format: "rules_match",
    cardPool: "originalset",
    ...options,
  });
}

export async function createHumanVsHumanSeriesLobby(
  page: Page,
  side: "runner" | "corp" = "runner",
  cardPool: "originalset" | "originalset_classic_proteus" = "originalset",
): Promise<string> {
  return createHumanVsHumanLobbyWithOptions(page, {
    side,
    format: "two_game_side_swap",
    cardPool,
  });
}

async function createHumanVsHumanLobbyWithOptions(
  page: Page,
  options: {
    side: "runner" | "corp" | "random";
    hostName?: string;
    format: "rules_match" | "two_game_side_swap";
    cardPool: "originalset" | "originalset_classic_proteus";
    visibility?: "private" | "public";
    playerClock?: boolean;
  },
): Promise<string> {
  await openApp(page);
  await page.getByTestId("play-mode-human-vs-human").click();
  await page
    .getByRole("button", {
      name: options.visibility === "public" ? "Öffentlich" : "Privat",
      exact: true,
    })
    .click();
  const swap = options.format === "two_game_side_swap";
  await page
    .getByTestId(
      swap
        ? "match-format-two-game-side-swap"
        : "match-format-fixed-pairing-repeat",
    )
    .click();
  await page.getByTestId("match-series-games").selectOption(swap ? "2" : "1");
  if (options.cardPool === "originalset_classic_proteus") {
    await page.locator(".cardSetPickerDisclosure > summary").click();
    await page.getByTestId("match-card-pool-classic").press("Space");
    await page.getByTestId("match-card-pool-proteus").press("Space");
    await expect(page.getByTestId("match-card-pool-classic")).toBeChecked();
    await expect(page.getByTestId("match-card-pool-proteus")).toBeChecked();
    await page.locator(".cardSetPickerDisclosure > summary").click();
  }
  await selectE2eDecks(page, "Dein Runner-Deck", "Dein Korp-Deck");
  const advancedOptions = page.getByTestId("advanced-match-options");
  if ((await advancedOptions.getAttribute("open")) === null)
    await advancedOptions.locator("summary").click();
  await expect(advancedOptions).toHaveAttribute("open", "");
  await page.getByLabel("Deine Startseite").selectOption(options.side);
  await page.getByLabel("Countdown").selectOption("3");
  if (options.playerClock)
    await page.getByLabel("Spielerzeit").selectOption("player_clock");
  await expect(page.getByTestId("match-seed")).toHaveCount(0);
  if (!(await hasAccountSession(page))) {
    const name = page.getByLabel("Name");
    if (/^Teilnehmer [AB]$/.test((await name.inputValue()).trim())) {
      await name.fill(
        options.hostName ??
          (options.side === "corp" ? "Host Corp V107" : "Host Runner V107"),
      );
    }
  }
  const publicCreated =
    options.visibility === "public"
      ? page.waitForResponse(
          (response) =>
            new URL(response.url()).pathname === "/api/matches" &&
            response.request().method() === "POST",
        )
      : null;
  await page.getByTestId("create-match").click();
  await expect(page.getByTestId("start-lobby")).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    page.getByRole("heading", {
      name:
        options.side === "random" ? /beim Start ausgelost/ : /Du startest als/,
    }),
  ).toBeVisible();
  await expect(page.getByText("Gegenüber: Wartet auf Gegenüber")).toBeVisible();
  if (publicCreated) {
    const response = await publicCreated;
    expect(response.ok()).toBe(true);
    const created = await response.json();
    expect(created.matchId).toBeTruthy();
    return BASE_URL + `/?matchId=${encodeURIComponent(created.matchId)}`;
  }
  const joinUrl = await page.getByTestId("join-link").inputValue();
  expect(joinUrl).toContain("joinToken=");
  return joinUrl;
}

export async function joinHumanVsHumanLobby(
  page: Page,
  joinUrl: string,
  options: {
    expectedDestination?: "lobby" | "active";
    expectedRunnerDeckOption?: RegExp;
  } = {},
): Promise<void> {
  await installE2eMatchStartSettings(page);
  const joinTarget = new URL(joinUrl, BASE_URL);
  const token = joinTarget.searchParams.get("joinToken");
  if (!token && joinTarget.searchParams.has("matchId")) {
    await page.goto(BASE_URL);
    await expect(page.getByTestId("setup-screen")).toBeVisible();
    if (await hasAccountSession(page))
      await expect(page.locator(".entryTabs .playerIdentity")).toBeVisible();
    await page.getByRole("button", { name: "Spiele finden", exact: true }).click();
    const matchId = joinTarget.searchParams.get("matchId")!;
    await page
      .getByTestId("public-games-panel")
      .locator(".publicGameCard")
      .filter({ has: page.locator(`code[title="${matchId}"]`) })
      .getByRole("button", { name: "Beitreten", exact: true })
      .click();
  } else {
    await page.goto(joinUrl);
  }
  await expect(page.getByTestId("setup-screen")).toBeVisible();
  // The access descriptor changes the join form and can close an already open deck picker.
  await expect(page.locator(".joinConsole .lobbyAccessBadge")).toBeVisible();
  await expect(
    page.locator(".joinConsole .deckSlotTrigger .deckSlotName").first(),
  ).not.toBeEmpty();
  if (await hasAccountSession(page)) {
    await expect(page.getByTestId("match-start-account-name")).toBeVisible();
  } else {
    const name = page.getByLabel("Name");
    await expect(name).toBeEditable();
    if (/^Teilnehmer [AB]$/.test((await name.inputValue()).trim())) {
      await name.fill("Joiner V107");
    }
  }
  // The join form resolves the link and deck defaults asynchronously.
  // Opening the picker during that update can close it under the next click.
  await expect(page.getByTestId("join-match")).toBeEnabled();
  await selectE2eDecks(page, "Dein Runner-Deck", "Dein Korp-Deck");
  if (options.expectedRunnerDeckOption) {
    await page
      .getByRole("button", { name: "Dein Runner-Deck", exact: true })
      .click();
    await page
      .getByRole("dialog", { name: "Dein Runner-Deck", exact: true })
      .getByRole("button", { name: options.expectedRunnerDeckOption })
      .first()
      .click();
  }
  if (token)
    await expect(page.getByTestId("join-link-input")).toHaveValue(/joinToken=/);
  await page.getByTestId("join-match").click();
  if (options.expectedDestination === "active") {
    await expect(page.getByTestId("active-game")).toBeVisible({
      timeout: 20_000,
    });
    return;
  }
  await expect(page.getByTestId("start-lobby")).toBeVisible({
    timeout: 20_000,
  });
  await expect(page.getByText("Startbereitschaftslobby")).toBeVisible();
}

async function hasAccountSession(page: Page): Promise<boolean> {
  const cookies = await page.context().cookies(BASE_URL);
  return cookies.some((cookie) => cookie.name === "ng_account_session");
}

export async function readyAndWaitForActive(
  host: Page,
  joiner: Page,
): Promise<void> {
  await host.getByTestId("ready-toggle").click();
  await joiner.getByTestId("ready-toggle").click();
  await expect(
    host.getByText(/Countdown bis|Startet automatisch/),
  ).toBeVisible();
  await waitForActiveAndResolveSetup(host, joiner);
}

export async function waitForActiveAndResolveSetup(
  host: Page,
  joiner: Page,
): Promise<void> {
  await expect(host.getByTestId("active-game")).toBeVisible({
    timeout: 20_000,
  });
  await expect(joiner.getByTestId("active-game")).toBeVisible({
    timeout: 20_000,
  });
  await resolveSetupChoices(host, joiner);
}

export async function clickFirstAction(
  page: Page,
  actionType: string,
): Promise<void> {
  const action = page
    .locator(`[data-testid="action-button"][data-action-type="${actionType}"]`)
    .first();
  await expect(action).toBeVisible();
  await action.click();
}

export function hiddenCorpInstallations(page: Page): Locator {
  // HQ and R&D also show card backs, even before the first installation.
  return page
    .getByTestId("server")
    .locator(".iceLane, .rootLane")
    .getByTestId("hidden-card");
}

export async function installFirstCorpCard(page: Page): Promise<string> {
  await clickActionIfVisible(page, "mandatory_draw");
  const cardSlots = page
    .locator(".handCardsRow .cardSlot")
    .filter({ has: page.getByTestId("known-card") });
  const draw = page
    .locator('[data-testid="action-button"][data-action-type="draw_card"]')
    .first();
  // In a standard Corp turn, two draws leave one click for the installation.
  for (let draws = 0; draws <= 2; draws += 1) {
    const title = await tryInstallCorpCardFromHq(page, cardSlots);
    if (title !== null) return title;
    if (draws === 2 || !(await draw.isVisible())) break;
    const handSize = await cardSlots.count();
    await draw.click();
    await expect(cardSlots).toHaveCount(handSize + 1);
  }
  throw new Error(
    "No legal Corp installation found in HQ after the available draws",
  );
}

async function tryInstallCorpCardFromHq(
  page: Page,
  cardSlots: Locator,
): Promise<string | null> {
  const count = await cardSlots.count();
  for (let index = count - 1; index >= 0; index -= 1) {
    const slot = cardSlots.nth(index);
    const card = slot.getByTestId("known-card");
    const marker = slot.getByTestId("card-action-marker");
    const title = await knownCardTitle(card);
    if (!title) continue;
    const cardClass = (await card.getAttribute("class")) ?? "";
    if (/\boperation\b/.test(cardClass)) continue;
    if (!(await marker.isVisible().catch(() => false))) continue;
    // Inside the exposed strip even when the fan rotates the card edges.
    await card.hover({ position: { x: 24, y: 32 }, timeout: 2_000 });
    await marker.click({ timeout: 2_000 });
    const install = page
      .locator(
        '[data-testid="card-action-button"][data-action-type="install_card"]',
      )
      .first();
    if (await locatorBecomesVisible(install, 1_500)) {
      await install.click();
      await expect(
        page
          .locator('[data-testid="server"] [data-testid="known-card"]')
          .first(),
      ).toBeVisible();
      return title;
    }
  }
  return null;
}

export async function exerciseCardDisplayModes(page: Page): Promise<void> {
  await expect(page.getByTestId("card-preview")).toBeVisible();
  const opponentCue = page.getByTestId("opponent-cue");
  if (await opponentCue.isVisible().catch(() => false)) {
    const dismissCue = page
      .getByRole("button", { name: /Ausblenden|Hinweis schließen/ })
      .first();
    if (await dismissCue.isVisible().catch(() => false)) {
      await dismissCue.click();
      await expect(opponentCue).toBeHidden();
    } else {
      await moveOpponentCueAwayFromPreview(page);
    }
  }
  await page.getByRole("button", { name: "Optionen öffnen" }).click();
  await page.getByRole("tab", { name: "Karten" }).click();
  const textMode = page.getByTestId("card-display-text").first();
  const compactMode = page.getByTestId("card-display-compact").first();
  const imageMode = page.getByTestId("card-display-image").first();
  await textMode.click();
  await expect(textMode).toHaveClass(/active/);
  await compactMode.click();
  await expect(compactMode).toHaveClass(/active/);
  await imageMode.click();
  await expect(imageMode).toHaveClass(/active/);
  await page.getByRole("button", { name: "Zurück zum aktiven Spiel" }).click();
  await expect(page.getByTestId("card-preview")).toBeVisible();
  await expect(page.getByTestId("card-preview")).toContainText(
    "Kartenvorschau",
  );
}

export async function expectActiveBoardBasics(page: Page): Promise<void> {
  await expect(page.getByTestId("legal-actions")).toBeVisible();
  const availability = page.getByTestId("action-availability");
  await expect(availability).toBeVisible();
  if (await page.locator(".playerBar").count()) {
    const active = page.locator(".playerBar").filter({ has: availability });
    await expect(active.locator("h2")).toContainText(/(Runner|Korp).*Zug \d+/);
    await expect(availability).toContainText(/Noch \d+ Aktion/);
    await expect(availability.getByTestId("action-slots")).toHaveAttribute(
      "aria-label",
      /verfügbar/,
    );
  } else {
    await expect(page.getByTestId("legal-actions").locator("h2")).toContainText(
      /Zug:\s*\d+\s+(Runner|Korp)\s+Aktionen/,
    );
    await expect(page.getByTestId("action-slots").first()).toContainText(
      "Aktionen",
    );
  }
  await expect(page.getByTestId("run-timeline")).toHaveCount(0);
  await expect
    .poll(async () => page.getByTestId("server").count())
    .toBeGreaterThan(2);
  await expect(page.getByTestId("credit-badge").first()).toHaveAttribute(
    "aria-label",
    /Credits/,
  );
}

export async function expectNoCriticalLayoutOverflow(
  page: Page,
): Promise<void> {
  const report = await page.evaluate(() => {
    const horizontalOverflow = Math.max(
      0,
      document.documentElement.scrollWidth - window.innerWidth,
    );
    const wideElements = Array.from(document.body.querySelectorAll("*"))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          className:
            typeof element.className === "string" ? element.className : "",
          testId: element.getAttribute("data-testid"),
          ariaLabel: element.getAttribute("aria-label"),
          text: (element.textContent ?? "")
            .trim()
            .replace(/\s+/g, " ")
            .slice(0, 80),
          left: Math.round(rect.left),
          right: Math.round(rect.right),
          width: Math.round(rect.width),
          visible: rect.width > 0 && rect.height > 0,
          out: rect.left < -4 || rect.right > window.innerWidth + 4,
        };
      })
      .filter((entry) => entry.visible && entry.out)
      .sort(
        (left, right) =>
          Math.max(Math.abs(right.left), right.right) -
          Math.max(Math.abs(left.left), left.right),
      )
      .slice(0, 8);
    const selectors = [
      '[data-testid="legal-actions"]',
      '[data-testid="run-timeline"]',
      '[data-testid="card-preview"]',
      '[data-testid="active-board"]',
      ".topbar",
      ".matchStrip",
    ];
    const outOfViewport = selectors.flatMap((selector) =>
      Array.from(document.querySelectorAll(selector)).map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          selector,
          left: rect.left,
          right: rect.right,
          width: rect.width,
          visible: rect.width > 0 && rect.height > 0,
          out: rect.left < -4 || rect.right > window.innerWidth + 4,
        };
      }),
    );
    return {
      horizontalOverflow,
      outOfViewport: outOfViewport.filter(
        (entry) => entry.visible && entry.out,
      ),
      wideElements,
    };
  });
  expect(
    report.horizontalOverflow,
    `document horizontal overflow: ${JSON.stringify(report.wideElements)}`,
  ).toBeLessThanOrEqual(12);
  expect(report.outOfViewport, "key surfaces outside viewport").toEqual([]);
}

export async function saveFlowScreenshot(
  page: Page,
  testInfo: TestInfo,
  name: string,
): Promise<void> {
  await page.screenshot({
    path: testInfo.outputPath(`${name}.png`),
    fullPage: true,
  });
}

async function clickActionIfVisible(
  page: Page,
  actionType: string,
): Promise<void> {
  const action = page
    .locator(`[data-testid="action-button"][data-action-type="${actionType}"]`)
    .first();
  if (await action.isVisible().catch(() => false)) {
    await action.click();
  }
}

async function locatorBecomesVisible(
  locator: Locator,
  timeout: number,
): Promise<boolean> {
  return locator
    .waitFor({ state: "visible", timeout })
    .then(() => true)
    .catch(() => false);
}

async function knownCardTitle(card: Locator): Promise<string | null> {
  const ariaTitle = titleFromKnownCardAriaLabel(
    await card.getAttribute("aria-label"),
  );
  if (isMeaningfulHiddenTitle(ariaTitle)) return ariaTitle;

  const textTitle = (await card.innerText())
    .split(/\r?\n/)
    .map((line) => line.trim())
    .find((line) => isMeaningfulHiddenTitle(line));
  return textTitle ?? null;
}

function titleFromKnownCardAriaLabel(label: string | null): string | null {
  if (!label?.startsWith("Karte ")) return null;
  const withoutPrefix = label.slice("Karte ".length);
  const setIndex = withoutPrefix.indexOf(", Set ");
  return (
    (setIndex >= 0
      ? withoutPrefix.slice(0, setIndex)
      : withoutPrefix.split(", ")[0]
    )?.trim() ?? null
  );
}

function isMeaningfulHiddenTitle(
  title: string | null | undefined,
): title is string {
  return Boolean(
    title &&
    title.length >= 3 &&
    /[A-Za-z0-9]/.test(title) &&
    !/^Verdeckte Karte$/i.test(title),
  );
}

async function selectE2eDecks(
  page: Page,
  runnerLabel: string,
  corpLabel: string,
): Promise<void> {
  await selectMatchStartDeck(page, runnerLabel, E2E_RUNNER_SNAPSHOT_ID);
  await selectMatchStartDeck(page, corpLabel, E2E_CORP_SNAPSHOT_ID);
}

export async function selectMatchStartDeck(
  page: Page,
  label: string,
  value: string,
): Promise<void> {
  await page.getByRole("button", { name: label, exact: true }).click();
  await page
    .getByRole("dialog", { name: label, exact: true })
    .locator(`[data-deck-value="${value}"]`)
    .click();
}

async function installE2eMatchStartSettings(page: Page): Promise<void> {
  await page.addInitScript(
    ({ storageKey, runnerSnapshotId, corpSnapshotId }) => {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          v: 1,
          mode: "host",
          playMode: "human_vs_human",
          humanSideSelection: "runner",
          humanAiSideSelection: "runner",
          matchFormat: "rules_match",
          matchCardPool: "originalset",
          runnerDifficulty: "normal",
          corpDifficulty: "normal",
          aiDeckPolicy: "fixed",
          testSetupMode: false,
          countdownSeconds: 3,
          playerClockMode: "none",
          playerClockMinutes: 10,
          playerClockGraceSeconds: 10,
          seed: "e2e",
          runnerDeckSource: "snapshot",
          corpDeckSource: "snapshot",
          participantBRunnerDeckSource: "snapshot",
          participantBCorpDeckSource: "snapshot",
          selectedRunnerSnapshotId: runnerSnapshotId,
          selectedCorpSnapshotId: corpSnapshotId,
          selectedParticipantBRunnerSnapshotId: runnerSnapshotId,
          selectedParticipantBCorpSnapshotId: corpSnapshotId,
          selectedRunnerLocalDeckId: "",
          selectedCorpLocalDeckId: "",
          selectedParticipantBRunnerLocalDeckId: "",
          selectedParticipantBCorpLocalDeckId: "",
        }),
      );
    },
    {
      storageKey: MATCH_START_SETTINGS_STORAGE_KEY,
      runnerSnapshotId: E2E_RUNNER_SNAPSHOT_ID,
      corpSnapshotId: E2E_CORP_SNAPSHOT_ID,
    },
  );
}

async function moveOpponentCueAwayFromPreview(page: Page): Promise<void> {
  const handle = page.getByRole("button", { name: "Hinweis verschieben" });
  const box = await handle.boundingBox();
  const viewport = page.viewportSize();
  if (!box || !viewport) return;

  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await page.mouse.move(24, Math.max(120, viewport.height - 160), { steps: 8 });
  await page.mouse.up();
}

async function resolveSetupChoices(...pages: Page[]): Promise<void> {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    let clicked = false;
    for (const page of pages) {
      const keep = page
        .getByRole("button", { name: "Hand behalten", exact: true })
        .first();
      if (await keep.isVisible().catch(() => false)) {
        await keep.click({ timeout: 2_000 }).catch(() => undefined);
        clicked = true;
      }
    }
    if (!clicked) return;
    await pages[0]?.waitForTimeout(250);
  }
}

async function advanceAiUntilHumanTurn(page: Page): Promise<void> {
  const actions = page
    .locator(".phoneBoardBar")
    .getByRole("button", { name: "Aktionen", exact: true });
  for (let attempt = 0; attempt < 8; attempt += 1) {
    if (
      (await actions.isVisible()) &&
      (await actions.getAttribute("aria-expanded")) === "false"
    )
      await actions.click();
    const humanCreditAction = page
      .locator('[data-testid="action-button"][data-action-type="gain_credit"]')
      .first();
    if (await humanCreditAction.isVisible().catch(() => false)) return;
    const aiStep = page.getByRole("button", {
      name: /Bot fortsetzen|Jetzt ausführen/,
    });
    if (await aiStep.isEnabled({ timeout: 1_000 }).catch(() => false)) {
      await aiStep.click();
      await page.waitForTimeout(250);
      continue;
    }
    await page.waitForTimeout(250);
  }
  await expect(
    page
      .locator('[data-testid="action-button"][data-action-type="gain_credit"]')
      .first(),
  ).toBeVisible();
}
