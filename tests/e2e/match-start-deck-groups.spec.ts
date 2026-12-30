import { deckIconFor } from "../../packages/shared/src/deck-icons";
import { expect, test } from "@playwright/test";
import names from "../../apps/web/i18n/standard-deck-names.json" with { type: "json" };
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import catalog from "../../data/decks/standard-deck-catalog-1.0.0.json" with { type: "json" };
import { CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY } from "../../apps/web/lib/storage-keys";
import { PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID } from "../../packages/runtime-data/src/product-default-decks";
import {
  BASE_URL,
  createHumanVsHumanLobby,
  joinHumanVsHumanLobby,
  selectMatchStartDeck,
  waitForMatchStartPreferences,
} from "./helpers/match-flow";

const template = catalog.decks.find(
  (deck) =>
    `standard_${deck.standardDeckId}_${deck.version}` ===
    PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
);
if (!template) throw new Error("match_start_test_runner_deck_missing");
const defaultRunnerNames = names[template.standardDeckId as keyof typeof names];
const personalDeck = {
  ...template,
  deckId: "e2e-personal-runner",
  iconId: "Vault",
  deckVersion: "1.0.0",
  name: "Mein eigenes Runner-Deck mit einem besonders langen Namen",
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

test("Deckaktionen erklären ihre Symbole bei Maus- und Tastaturbedienung", async ({
  page,
}) => {
  await page.goto(BASE_URL);
  await waitForMatchStartPreferences(page);
  await selectMatchStartDeck(
    page,
    "Dein Runner-Deck",
    PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
  );
  const slot = page.locator(".matchStartDecks .deckSlotSelect.runner").first();
  const actions = slot.locator(".deckSlotControlRow > button");
  await expect(actions).toHaveCount(3);
  // Wait for format validation to stop resizing the rows under the pointer.
  await expect(page.getByTestId("create-match")).toBeEnabled({
    timeout: 45_000,
  });
  await expect(slot.locator(".deckSlotProblem")).toHaveCount(0);
  const tip = slot.getByRole("tooltip");
  for (const action of await actions.all()) {
    await action.hover();
    await expect(tip).toHaveText((await action.getAttribute("aria-label"))!);
    await expect(tip).toBeInViewport({ ratio: 0.99 });
    await page.keyboard.press("Escape");
    await expect(tip).toBeHidden();
  }
  await slot.locator(".deckSlotTrigger").focus();
  await page.keyboard.press("Tab");
  const performance = slot.locator("[data-deck-performance]");
  await expect(performance).toBeFocused();
  await expect(tip).toHaveText((await performance.getAttribute("aria-label"))!);
  await page.keyboard.press("Enter");
  await expect(page.locator(".performancePanel")).toBeVisible();
  await expect(tip).toBeHidden();
});

test.describe("Mobile Deckauswahl als Gast", () => {
  test.use({ hasTouch: true, viewport: { width: 390, height: 750 } });

  test("Runner-Deck direkt am Feld öffnen und per Touch ersetzen", async ({
    page,
  }) => {
    const empty = { ...personalDeck, name: "Neues Runner-Deck", cards: [] };
    await page.route("**/api/decks/library", (route) =>
      route.fulfill({ json: { decks: [empty] } }),
    );
    await page.goto(BASE_URL);
    const runner = page.locator(".matchStartDecks .runner .deckSlotTrigger");
    const corp = page.locator(".matchStartDecks .corp .deckSlotTrigger");
    await expect(runner).toContainText(empty.name);
    await expect(corp.locator(".deckSlotName")).toHaveText(
      names.standard_corp_cheap_bag_tricks.de,
    );
    await expect(page.getByTestId("create-match")).toBeDisabled();
    await runner.evaluate((button) =>
      window.scrollBy(0, button.getBoundingClientRect().top - 300),
    );
    await runner.tap();
    const menu = page.locator(".matchStartDecks .runner").getByRole("dialog");
    await expect(menu).toBeInViewport({ ratio: 0.99 });
    const deck = menu
      .locator(".deckSlotOption")
      .filter({ hasText: defaultRunnerNames.de });
    await expect(deck).toBeEnabled();
    const field = (await runner.boundingBox())!;
    const list = (await menu.boundingBox())!;
    // The popup stays below and close to its own field; the CSS gap may change.
    const belowGap = list.y - field.y - field.height;
    expect(belowGap).toBeGreaterThanOrEqual(0);
    expect(belowGap).toBeLessThanOrEqual(field.height);
    await deck.tap();
    await expect(menu).toBeHidden();
    await expect(runner.locator(".deckSlotName")).toHaveText(
      defaultRunnerNames.de,
    );
    await expect(corp.locator(".deckSlotName")).toHaveText(
      names.standard_corp_cheap_bag_tricks.de,
    );
    await expect(page.getByTestId("create-match")).toBeEnabled();
    await runner.tap();
    await expect(deck).toHaveAttribute("aria-pressed", "true");
    await runner.tap();
    await expect(menu).toBeHidden();

    await corp.evaluate((button) =>
      window.scrollBy(0, button.getBoundingClientRect().bottom - 690),
    );
    await corp.tap();
    const corpMenu = page.locator(".matchStartDecks .corp").getByRole("dialog");
    await expect(corpMenu).toBeInViewport({ ratio: 0.99 });
    const corpField = (await corp.boundingBox())!;
    const corpList = (await corpMenu.boundingBox())!;
    const aboveGap = corpField.y - corpList.y - corpList.height;
    expect(aboveGap).toBeGreaterThanOrEqual(0);
    expect(aboveGap).toBeLessThanOrEqual(corpField.height);
    await corpMenu.locator('[data-deck-value="random:standard"]').tap();
    await expect(corpMenu).toBeHidden();
    await expect(corp.locator(".deckSlotName")).toHaveText(
      de.Decks.selection.randomStandard,
    );
    await expect(runner.locator(".deckSlotName")).toHaveText(
      defaultRunnerNames.de,
    );
  });
});

for (const [locale, width] of [
  ["de", 1280],
  ["en", 390],
  ["fr", 320],
] as const) {
  test(`Deckgruppen in ${locale}: einklappen, auswählen und per Tastatur bedienen`, async ({
    page,
    context,
  }) => {
    const messages = { de, en, fr }[locale];
    await context.addCookies([
      { name: "netgrid.locale", value: locale, url: BASE_URL },
    ]);
    await page.setViewportSize({ width, height: 900 });
    await page.route("**/api/decks/library", (route) =>
      route.fulfill({ json: { decks: [personalDeck] } }),
    );
    await page.goto(BASE_URL);
    await expect(page.getByTestId("setup-screen")).toBeVisible({
      timeout: 45_000,
    });
    const slot = page.locator(".deckSlotSelect.runner").first();
    const trigger = slot.locator(".deckSlotTrigger");
    const label = await trigger.getAttribute("aria-label");
    if (!label) throw new Error("match_start_deck_label_missing");
    await selectMatchStartDeck(page, label, PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID);
    await expect(trigger.locator(".deckIcon")).toHaveAttribute(
      "data-deck-icon",
      deckIconFor(template.standardDeckId),
    );
    const selectedName = trigger.locator(".deckSlotName");
    await expect(selectedName).toHaveText(defaultRunnerNames[locale]);
    await trigger.click();
    const menu = slot.getByRole("dialog");
    const standardHeading = menu.getByRole("button", {
      name: messages.Decks.selection.groups.standard,
      exact: true,
    });
    const personalHeading = menu.getByRole("button", {
      name: messages.Decks.selection.groups.personal,
      exact: true,
    });
    const standardOption = menu.locator(
      `[data-deck-value="${PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID}"]`,
    );
    const personalOption = menu.locator(
      `[data-deck-value="local:${personalDeck.deckId}"]`,
    );
    await expect(standardHeading.locator("svg").first()).toHaveClass(
      /lucide-layers/,
    );
    await expect(personalHeading.locator("svg").first()).toHaveClass(
      /lucide-user-round/,
    );
    await expect(standardOption.locator(".deckIcon")).toHaveAttribute(
      "data-deck-icon",
      deckIconFor(template.standardDeckId),
    );
    await expect(standardOption).toHaveAttribute("aria-pressed", "true");
    await expect(personalOption.locator(".deckIcon")).toHaveAttribute(
      "data-deck-icon",
      personalDeck.iconId,
    );
    await standardHeading.click();
    await expect(standardHeading).toHaveAttribute("aria-expanded", "false");
    await expect(standardOption).toBeHidden();
    await expect(personalOption).toBeVisible();
    await personalHeading.click();
    await expect(personalOption).toBeHidden();
    await expect(selectedName).toHaveText(defaultRunnerNames[locale]);
    await personalHeading.click();
    await personalOption.click();
    await expect(menu).toBeHidden();
    await expect(selectedName).toHaveText(personalDeck.name);
    await expect(selectedName).toBeVisible();
    expect(
      await selectedName.evaluate(
        (element) =>
          element.scrollWidth <= element.clientWidth + 1 &&
          element.scrollHeight <= element.clientHeight + 1,
      ),
    ).toBe(true);
    const deckRows = await page
      .locator(".matchStartDecks > .deckSlotSelect")
      .evaluateAll((slots) =>
        slots.map((slot) => slot.getBoundingClientRect().toJSON()),
      );
    expect(deckRows).toHaveLength(2);
    expect(deckRows[0].left).toBe(deckRows[1].left);
    expect(deckRows[0].width).toBe(deckRows[1].width);
    expect(deckRows[0].bottom).toBeLessThan(deckRows[1].top);
    await expect(trigger.locator(".deckIcon")).toHaveAttribute(
      "data-deck-icon",
      personalDeck.iconId,
    );
    await expect(trigger).toBeFocused();
    await trigger.press("ArrowDown");
    await expect(personalOption).toHaveAttribute("aria-pressed", "true");
    await expect(personalOption).toBeFocused();
    await personalOption.press("Home");
    await expect(standardHeading).toBeFocused();
    await standardHeading.press("Enter");
    await expect(standardOption).toBeVisible();
    await standardHeading.press("ArrowDown");
    const randomOption = menu.locator('[data-deck-value="random:standard"]');
    await expect(randomOption).toBeFocused();
    await randomOption.press("Enter");
    await expect(trigger.locator("svg").first()).toHaveClass(/lucide-dices/);
    await trigger.click();
    await menu.press("Escape");
    await expect(menu).toBeHidden();
    await expect(trigger).toBeFocused();
    await trigger.click();
    await menu
      .getByRole("button", {
        name: messages.Decks.selection.groups.personal,
        exact: true,
      })
      .press("End");
    await expect(personalOption).toBeFocused();
    await personalOption.press("Tab");
    await expect(menu).toBeHidden();
    await trigger.click();
    const bounds = await menu.evaluate((element) => ({
      left: element.getBoundingClientRect().left,
      right: element.getBoundingClientRect().right,
      overflowing: element.scrollWidth > element.clientWidth + 1,
    }));
    expect(bounds.left).toBeGreaterThanOrEqual(0);
    expect(bounds.right).toBeLessThanOrEqual(width);
    expect(bounds.overflowing).toBe(false);
    await page
      .getByRole("button", {
        name: messages.AppShell.navigation.play,
        exact: true,
      })
      .click();
    await expect(menu).toBeHidden();
    await expect(selectedName).toHaveText(
      messages.Decks.selection.randomStandard,
    );
    const humanVsAi = page.getByTestId("play-mode-human-vs-ai");
    await humanVsAi.click();
    await expect(humanVsAi).toHaveAttribute("aria-pressed", "true");
    const humanVsHuman = page.getByTestId("play-mode-human-vs-human");
    await humanVsHuman.click();
    await expect(humanVsHuman).toHaveAttribute("aria-pressed", "true");
    const seriesLength = page.getByTestId("match-series-games");
    const format = page.getByTestId("match-format-two-game-side-swap");
    await expect(page.locator(".matchStartFormatRow button")).toHaveCount(2);
    await expect(seriesLength).toHaveValue("1");
    for (const count of [1, 2, 3, 4, 5, 6]) {
      await expect(
        seriesLength.locator(`option[value="${count}"]`),
      ).toHaveCount(1);
    }
    await format.click();
    await expect(seriesLength).toHaveValue("2");
    await expect(seriesLength.locator('option[value="1"]')).toHaveCount(0);
    for (const count of [2, 3, 4, 5, 6]) {
      await expect(
        seriesLength.locator(`option[value="${count}"]`),
      ).toHaveCount(1);
    }
    await expect(format).toHaveAttribute("aria-pressed", "true");
    await expect(seriesLength).toHaveAccessibleDescription(
      messages.MatchStart.choices.pairHelp,
    );
    await seriesLength.selectOption("3");
    await expect(seriesLength).toHaveAccessibleDescription(
      messages.MatchStart.choices.oddSeriesHelp,
    );
    await seriesLength.selectOption("4");
    const repeat = page.getByTestId("match-format-fixed-pairing-repeat");
    await repeat.click();
    await expect(repeat).toHaveAttribute("aria-pressed", "true");
    await expect(seriesLength).toHaveValue("4");
    await expect(seriesLength).toHaveAccessibleDescription(
      messages.MatchStart.choices.repeatHelp,
    );
    await seriesLength.selectOption("1");
    await expect(seriesLength).toHaveAccessibleDescription(
      messages.MatchStart.choices.singleHelp,
    );
    await expect(repeat).toHaveAttribute("aria-pressed", "true");
    await seriesLength.selectOption("6");
    await expect(seriesLength).toHaveValue("6");
    await seriesLength.selectOption("1");
    await seriesLength.press("Shift+Tab");
    const tooltip = page.locator(".matchStartFormatRow").getByRole("tooltip");
    await expect(tooltip).toContainText(
      messages.MatchStart.choices.seriesScoring,
    );
    await page.keyboard.press("Escape");
    await expect(tooltip).toBeHidden();
    await format.click();
    await expect(seriesLength).toHaveValue("2");
  });
}

test("Leere eigene Deckgruppe und getrennte Auswahl pro Seite", async ({
  page,
}) => {
  await page.route("**/api/decks/library", (route) =>
    route.fulfill({ json: { decks: [] } }),
  );
  await page.goto(BASE_URL);
  const slot = page.locator(".deckSlotSelect.runner").first();
  await slot.locator(".deckSlotTrigger").click();
  await expect(
    slot
      .getByRole("group", { name: de.Decks.selection.groups.personal })
      .getByText(de.Decks.selection.noPersonalDecks),
  ).toBeVisible();
  await page.locator(".deckSlotSelect.corp .deckSlotTrigger").first().click();
  await expect(slot.getByRole("dialog")).toBeHidden();
  await expect(
    page.locator(".deckSlotSelect.corp").first().getByRole("dialog"),
  ).toBeVisible();
});

test("Gewählte Standarddecks funktionieren beim Erstellen und Beitreten", async ({
  page,
  browser,
}) => {
  const joinUrl = await createHumanVsHumanLobby(page);
  const joinContext = await browser.newContext();
  try {
    const guest = await joinContext.newPage();
    await guest.route("**/api/decks/library", (route) =>
      route.fulfill({ json: { decks: [personalDeck] } }),
    );
    await guest.goto(joinUrl);
    await expect(guest.getByTestId("join-eligible")).toBeVisible();
    const runner = guest.locator(
      ".joinConsole .deckSlotSelect.runner .deckSlotTrigger",
    );
    await runner.click();
    await guest
      .locator(`[data-deck-value="local:${personalDeck.deckId}"]`)
      .click();
    await runner.click();
    await expect(
      guest
        .locator(
          '.deckSlotMenu:popover-open [data-deck-value^="standard_"]:enabled',
        )
        .first(),
    ).toBeInViewport();
    await guest.keyboard.press("Escape");
    await joinHumanVsHumanLobby(guest, joinUrl);
    await expect(page.getByTestId("start-lobby")).toBeVisible();
  } finally {
    await joinContext.close();
  }
});

test("Spielstart zeigt den Account kompakt und erklärt die Startseiten der KI-Serie", async ({
  page,
  context,
}) => {
  const displayName = "Spielstart-Konto";
  await context.addCookies([
    { name: "netgrid.locale", value: "de", url: BASE_URL },
  ]);
  await page.route("**/api/account/session", (route) =>
    route.fulfill({
      json: {
        account: {
          accountId: "spielstart",
          displayName,
          status: "active",
          role: "user",
        },
        session: {
          sessionId: "spielstart-session",
          accountId: "spielstart",
          authStrength: "local_profile",
          expiresAt: "2099-01-01T00:00:00Z",
        },
        csrfToken: "test-only",
      },
    }),
  );
  await page.route("**/api/account/ui-preferences", (route) =>
    route.fulfill({
      json: { chronicleWidth: "wide", options: { portrait: "runner-1" } },
    }),
  );
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto(BASE_URL);
  const navigation = page.locator(".entryTabs");
  await expect(navigation.getByRole("button").first()).toHaveText(
    "Spiele finden",
  );
  await expect(navigation.locator('[aria-current="page"]')).toHaveText(
    "Spiele finden",
  );
  await expect(page.getByTestId("public-games-panel")).toBeVisible();
  await expect(page.getByTestId("join-by-link")).toHaveCount(0);
  const identity = navigation.locator(".playerIdentity");
  await expect(identity).toHaveAttribute("title", displayName);
  const profileTab = navigation.getByRole("button", { name: /Profil/ });
  const playTab = navigation.getByRole("button", {
    name: "Neues Spiel",
    exact: true,
  });
  await expect(profileTab).toBeVisible();
  expect(
    await profileTab.evaluate(
      (el) =>
        el.scrollWidth <= el.clientWidth &&
        el.getBoundingClientRect().height <=
          parseFloat(getComputedStyle(el).minHeight),
    ),
  ).toBe(true);
  await page.setViewportSize({ width: 375, height: 900 });
  await expect(identity.locator(".playerPortrait")).toBeVisible();
  await expect(profileTab).toBeInViewport();
  await page.setViewportSize({ width: 1280, height: 900 });
  await playTab.click();
  const accountName = page.getByTestId("match-start-account-name");
  await expect(accountName).toHaveText(displayName);
  const profile = page.getByRole("region", {
    name: de.MatchStart.host.playerProfile,
  });
  const accountBox = await profile.boundingBox();
  expect(accountBox?.height).toBeLessThanOrEqual(44);

  await page.getByTestId("play-mode-ai-vs-ai").click();
  await expect(page.getByTestId("create-match")).toHaveText(
    de.MatchStart.host.watchSimulation,
  );
  await page.getByTestId("match-format-two-game-side-swap").click();
  await expect(page.getByTestId("rules-format-select")).toBeVisible();
  await expect(
    page.getByText(de.MatchStart.host.aiSeriesSeats, { exact: false }),
  ).toBeVisible();
  await expect(
    page.locator('.matchStartSettings option[value="hard"]'),
  ).toHaveCount(0);

  await expect(
    page.getByRole("button", { name: "Beitreten", exact: true }),
  ).toHaveCount(0);
  const invitation = page.getByTestId("join-by-link");
  await expect(invitation).toHaveAccessibleName(de.MatchStart.join.byLink);
  await invitation.click();
  await expect(invitation).toHaveCount(0);
  const link = page.getByTestId("join-link-input");
  await expect(link).toBeFocused();
  await expect(page.locator(".joinConsole input")).toHaveCount(1);
  await link.fill("https://example.invalid/?matchId=incomplete");
  await expect(link).toHaveAccessibleDescription(
    de.MatchStart.join.invalidLink,
  );
  await link.clear();
  await expect(link).toHaveAttribute("aria-invalid", "false");
  await expect(page.locator(".joinConsole .deckSlotTrigger")).toHaveCount(0);
});

test("Deckfilter und Liste bleiben am Formularrand bedienbar", async ({
  page,
  context,
}) => {
  await context.addCookies([
    { name: "netgrid.locale", value: "de", url: BASE_URL },
  ]);
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.addInitScript(
    (key) => localStorage.setItem(key, JSON.stringify({ cardLanguage: "de" })),
    CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
  );
  await page.route("**/api/decks/library", (route) =>
    route.fulfill({
      json: {
        decks: [
          {
            ...personalDeck,
            cards: [...personalDeck.cards, { cardId: 139, quantity: 1 }],
          },
        ],
      },
    }),
  );
  await page.goto(BASE_URL);
  await page.getByTestId("rules-format-select").selectOption("one_fifteenth");
  await selectMatchStartDeck(
    page,
    de.MatchStart.host.yourRunnerDeck,
    PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
  );

  const runnerMenu = page
    .locator(".matchStartDecks .runner")
    .getByRole("dialog");
  for (const side of ["runner", "corp"] as const) {
    const slot = page.locator(`.matchStartDecks .${side}`);
    await slot.locator(".deckSlotTrigger").click();
    const menu = slot.getByRole("dialog");
    if (side === "corp") await expect(runnerMenu).toBeHidden();

    await expect(menu).toBeInViewport({ ratio: 0.99 });
    const checkbox = menu.getByRole("checkbox", {
      name: de.Decks.selection.showNonMatching,
    });
    await expect(checkbox).toBeInViewport({ ratio: 1 });
    await checkbox.check();
    await expect(checkbox).toBeChecked();
    await expect(
      menu.locator("button.deckSlotOption:disabled").first(),
    ).toBeVisible();
    if (side === "runner") {
      const incompatibleDeck = menu.locator(
        `[data-deck-value="local:${personalDeck.deckId}"]`,
      );
      await expect(incompatibleDeck).toBeDisabled();
      await expect(incompatibleDeck).toContainText(
        "Karte Bohrkopf (Proteus) liegt außerhalb des gewählten Kartenpools.",
      );
    }

    const list = menu.locator(".deckSlotMenuList");
    const scrollTop = await list.evaluate((element) => {
      element.scrollTop = element.scrollHeight;
      return element.scrollTop;
    });
    expect(scrollTop).toBeGreaterThan(0);
    await expect(checkbox).toBeInViewport({ ratio: 1 });
    await checkbox.uncheck();
    await expect(checkbox).not.toBeChecked();
    await expect(menu.locator("button.deckSlotOption:disabled")).toHaveCount(0);
  }
});
