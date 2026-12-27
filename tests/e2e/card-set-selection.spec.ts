import { expect, test, type Locator } from "@playwright/test";
import {
  BASE_CARD_SET_ID,
  SELECTABLE_CARD_SETS,
} from "../../packages/shared/src/card-sets";
import { DEFAULT_RULES_FORMAT } from "../../packages/shared/src/rules-format";
import type { AccountMatchStartPreferences } from "../../apps/web/features/account/account-match-start-preferences-client";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import { MATCH_START_SETTINGS_STORAGE_KEY } from "../../apps/web/lib/storage-keys";
import {
  BASE_URL,
  selectMatchStartDeck,
  waitForMatchStartPreferences,
} from "./helpers/match-flow";

test("Eine ungültige Account-Setauswahl gelangt nicht in den Seitenzustand", async ({
  page,
  context,
}) => {
  test.setTimeout(120_000);
  const serverUrl = process.env.NETGRID_E2E_SERVER_URL;
  if (!serverUrl) throw new Error("isolated_e2e_server_url_missing");
  await context.addCookies([
    { name: "netgrid.locale", value: "de", url: BASE_URL },
  ]);
  const login = await page.request.post(`${serverUrl}/api/account/login`, {
    headers: { origin: BASE_URL },
    data: {
      loginName: "stats_alpha",
      password: "Statistik Browser Alpha 2026!",
    },
  });
  expect(login.ok()).toBe(true);
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  const validPreferences = {
    schemaVersion: "netgrid-account-match-start-preferences-v1",
    playMode: "human_vs_ai",
    humanSideSelection: "runner",
    humanAiSideSelection: "runner",
    matchFormat: "rules_match",
    seriesGamesPlanned: 2,
    matchCardPool: "originalset",
    rulesFormatId: DEFAULT_RULES_FORMAT,
    traceRulesProfile: "modern_open",
    runnerDifficulty: "normal",
    corpDifficulty: "normal",
    aiDeckPolicy: "selected",
    countdownSeconds: 3,
    playerClockMode: "none",
    playerClockMinutes: 15,
    playerClockGraceSeconds: 5,
    playerClockGraceReset: "player_change",
  } satisfies AccountMatchStartPreferences;
  await page.route("**/api/account/match-start-preferences", (route) => {
    if (route.request().method() !== "GET") return route.continue();
    return route.fulfill({
      json: {
        preferences: {
          ...validPreferences,
          matchCardPool: "originalset_classic_proteus_maintenance_window",
        },
        invalidDeckSlots: [],
      },
    });
  });
  await page.goto(BASE_URL);
  await expect(page.locator(".entryTabs .playerIdentity")).toBeVisible();
  await page.getByRole("button", { name: "Spiel", exact: true }).click();
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: de.Notices.preferencesLoadFailed }),
  ).toBeVisible({ timeout: 45_000 });
  await expect(page.getByTestId("setup-screen")).toBeVisible();
  const disclosure = page.locator(".cardSetPickerDisclosure");
  await disclosure.locator("summary").click();
  await expect(
    page.getByTestId("match-card-pool-" + BASE_CARD_SET_ID),
  ).toBeChecked();
  await expect(
    page.getByTestId("match-card-pool-maintenance-window"),
  ).not.toBeChecked();
  await page.getByTestId("match-card-pool-maintenance-window").check();
  await expect(
    page.getByTestId("match-card-pool-maintenance-window"),
  ).toBeChecked();
  expect(errors).toEqual([]);
  await page.unroute("**/api/account/match-start-preferences");
  await page.reload();
  await expect(page.locator(".entryTabs .playerIdentity")).toBeVisible();
  await page.getByRole("button", { name: "Spiel", exact: true }).click();
  await waitForMatchStartPreferences(page);
  await expect(page.getByTestId("setup-screen")).toBeVisible();
  await expect(disclosure.locator("summary")).toHaveText(
    de.CardSets.selectedCount
      .replace("{selected}", "1")
      .replace("{total}", String(SELECTABLE_CARD_SETS.length)),
  );
  await expect(
    page
      .getByRole("alert")
      .filter({ hasText: de.Notices.preferencesLoadFailed }),
  ).toHaveCount(0);
  expect(errors).toEqual([]);
});

async function expectContained(picker: Locator, viewportWidth: number) {
  const bounds = await picker.evaluate((element) => ({
    right: element.getBoundingClientRect().right,
    overflowing: [...element.querySelectorAll(".cardSetOption")].some(
      (option) => option.scrollWidth > option.clientWidth + 1,
    ),
  }));
  expect(bounds.right).toBeLessThanOrEqual(viewportWidth);
  expect(bounds.overflowing).toBe(false);
}

for (const locale of ["de", "en", "fr"] as const) {
  test(`Setauswahl in ${locale}: kompakter Spielstart und direkte Filter bei schmaler Breite`, async ({
    page,
    context,
  }, testInfo) => {
    test.setTimeout(120_000);
    const messages = { de, en, fr }[locale];
    const selectedCount = messages.CardSets.selectedCount
      .replace("{selected}", "2")
      .replace("{total}", String(SELECTABLE_CARD_SETS.length));
    await context.addCookies([
      { name: "netgrid.locale", value: locale, url: BASE_URL },
    ]);
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(BASE_URL);
    await expect(page.getByTestId("setup-screen")).toBeVisible({
      timeout: 45_000,
    });

    await waitForMatchStartPreferences(page);
    const matchPicker = page.locator(".cardSetPicker.compact");
    const disclosure = matchPicker.locator("details");
    await expect(disclosure).not.toHaveAttribute("open", "");
    await disclosure.locator("summary").click();
    const requiredBase = page.getByTestId("match-card-pool-originalset-v1");
    await expect(requiredBase).toBeChecked();
    await expect(requiredBase).toBeDisabled();
    await page.getByTestId("match-card-pool-maintenance-window").check();
    await expect(
      page.getByTestId("match-card-pool-maintenance-window"),
    ).toBeChecked();
    await disclosure.locator("summary").press("Escape");
    await expect(disclosure).not.toHaveAttribute("open", "");
    await expect(disclosure.locator("summary")).toHaveText(selectedCount);
    await expectContained(matchPicker, 320);
    await expect
      .poll(() =>
        page.evaluate(
          (key) => window.localStorage.getItem(key),
          MATCH_START_SETTINGS_STORAGE_KEY,
        ),
      )
      .toContain('"matchCardPool":"originalset_maintenance-window"');
    await page.reload();
    await waitForMatchStartPreferences(page);
    await expect(disclosure.locator("summary")).toHaveText(selectedCount);
    await disclosure.locator("summary").click();
    await expect(
      page.getByTestId("match-card-pool-maintenance-window"),
    ).toBeChecked();
    await expect(requiredBase).toBeEnabled();
    await requiredBase.uncheck();
    await expect(requiredBase).not.toBeChecked();
    await expect(
      page.getByTestId("match-card-pool-maintenance-window"),
    ).toBeDisabled();
    await expect
      .poll(() =>
        page.evaluate(
          (key) => localStorage.getItem(key),
          MATCH_START_SETTINGS_STORAGE_KEY,
        ),
      )
      .toContain('"matchCardPool":"maintenance-window"');
    await page.reload();
    await expect(disclosure.locator("summary")).toHaveText(
      messages.CardSets.selectedCount
        .replace("{selected}", "1")
        .replace("{total}", String(SELECTABLE_CARD_SETS.length)),
    );
    await disclosure.locator("summary").click();
    await expect(requiredBase).not.toBeChecked();
    await expect(requiredBase).toBeEnabled();
    await expect(
      page.getByTestId("match-card-pool-maintenance-window"),
    ).toBeChecked();
    await matchPicker
      .getByRole("button", { name: messages.CardSets.baseOnly, exact: true })
      .click();
    await expect(
      page.getByTestId("match-card-pool-maintenance-window"),
    ).not.toBeChecked();
    await expect(requiredBase).toBeChecked();

    await page
      .getByRole("button", { name: /^(Katalog|Catalog|Catalogue)$/ })
      .click();
    await expect(page.locator(".catalogItem").first()).toBeVisible();
    await page.locator(".catalogFilterToggle").click();
    const catalogPicker = page.locator(".catalogSetPicker");
    const names = SELECTABLE_CARD_SETS.map((set) => set.displayNames[locale]);
    await expect(catalogPicker.locator(".cardSetOptionName")).toHaveText(names);
    const catalogBase = page.getByTestId("catalog-card-pool-originalset-v1");
    await expect(catalogBase).toBeEnabled();
    await catalogBase.uncheck();
    await expect(catalogBase).not.toBeChecked();
    await catalogPicker
      .getByRole("button", { name: messages.CardSets.none, exact: true })
      .click();
    await expect(page.locator(".catalogItem")).toHaveCount(0);
    await catalogPicker
      .getByRole("button", { name: messages.CardSets.all, exact: true })
      .click();
    await expect(catalogBase).toBeChecked();
    await expectContained(catalogPicker, 320);
    const separated = await page
      .locator(".catalogControls")
      .evaluate((element) => {
        const picker = element
          .querySelector(".catalogSetPicker")!
          .getBoundingClientRect();
        return [...element.querySelectorAll(":scope > label")].every(
          (label) => label.getBoundingClientRect().top >= picker.bottom,
        );
      });
    expect(separated).toBe(true);

    await page
      .getByRole("button", {
        name: /^(Deck-Editor|Deck editor|Éditeur de deck)$/,
      })
      .click();
    await page
      .getByRole("button", {
        name: messages.Decks.editor.newRunnerDeck,
        exact: true,
      })
      .click();
    await page
      .locator(".deckLibraryFilterButton")
      .filter({ hasText: messages.Decks.editor.filter })
      .click();
    const deckPicker = page.locator(".deckBuilderTypes .cardSetPicker.direct");
    await expect(deckPicker.locator(".cardSetOptionName")).toHaveText(names);
    const deckBase = page.getByTestId("deck-editor-card-pool-originalset-v1");
    await expect(deckBase).toBeEnabled();
    await deckBase.uncheck();
    await expect(deckBase).not.toBeChecked();
    await expectContained(deckPicker, 320);
    if (locale === "de") {
      await page.setViewportSize({ width: 1280, height: 900 });
      await expectContained(deckPicker, 1280);
      await page.getByRole("button", { name: "Katalog", exact: true }).click();
      await expectContained(catalogPicker, 1280);
      await catalogPicker.screenshot({
        path: testInfo.outputPath("set-filter-desktop.png"),
      });
      await page.getByRole("button", { name: "Spiel", exact: true }).click();
      await expectContained(matchPicker, 1280);
      await matchPicker.screenshot({
        path: testInfo.outputPath("set-pool-desktop.png"),
      });
    }
  });
}

test("Spielstart verwendet ausschließlich die gewählten Wartungsfenster-Decks ohne Originalset", async ({
  page,
}) => {
  await page.goto(BASE_URL);
  await expect(page.getByTestId("setup-screen")).toBeVisible({
    timeout: 45_000,
  });
  await waitForMatchStartPreferences(page);
  await page.getByTestId("play-mode-human-vs-human").click();
  await page.locator(".cardSetPickerDisclosure > summary").click();
  await page.getByTestId("match-card-pool-maintenance-window").check();
  await page.getByTestId("match-card-pool-originalset-v1").uncheck();
  await page.locator(".cardSetPickerDisclosure > summary").click();
  const runner =
    "standard_standard_runner_modellcup_drei_karten_tief_auf_vorschuss_1.0.0";
  const corp = "standard_standard_corp_modellcup_auftragstakt_1.0.0";
  await selectMatchStartDeck(page, "Dein Runner-Deck", runner);
  await selectMatchStartDeck(page, "Dein Korp-Deck", corp);
  await page.getByLabel("Name", { exact: true }).fill("Nur Wartungsfenster");
  const request = page.waitForRequest(
    (request) =>
      new URL(request.url()).pathname === "/api/matches" &&
      request.method() === "POST",
  );
  await page.getByTestId("create-match").click();
  const body = (await request).postDataJSON();
  expect(body.settings.cardPool).toBe("maintenance-window");
  expect(body.participantADecks).toMatchObject({
    runnerDeckSnapshotId: runner,
    corpDeckSnapshotId: corp,
  });
  await expect(page.getByTestId("start-lobby")).toBeVisible({
    timeout: 20_000,
  });
});
