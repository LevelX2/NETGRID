import { expect, test } from "@playwright/test";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import catalog from "../../data/decks/standard-deck-catalog-1.0.0.json" with { type: "json" };
import { PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID } from "../../packages/runtime-data/src/product-default-decks";
import {
  BASE_URL,
  createHumanVsHumanLobby,
  joinHumanVsHumanLobby,
  selectMatchStartDeck,
} from "./helpers/match-flow";

const template = catalog.decks.find(
  (deck) =>
    `standard_${deck.standardDeckId}_${deck.version}` ===
    PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID,
);
if (!template) throw new Error("match_start_test_runner_deck_missing");
const personalDeck = {
  ...template,
  deckId: "e2e-personal-runner",
  deckVersion: "1.0.0",
  name: "Mein eigenes Runner-Deck mit einem besonders langen Namen",
  createdAt: "2026-12-01T10:00:00Z",
  updatedAt: "2026-12-01T10:00:00Z",
};

for (const [locale, width] of [
  ["de", 1280],
  ["en", 390],
  ["fr", 320],
] as const) {
  test(`Deckgruppen in ${locale}: einklappen, auswählen und per Tastatur bedienen`, async ({
    page,
    context,
  }) => {
    const messages = { de, en, fr }[locale].Decks.selection;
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
    await expect(trigger.locator("svg").first()).toHaveClass(/lucide-layers/);
    const original = await trigger.innerText();
    await trigger.click();
    const menu = slot.getByRole("dialog");
    const standardHeading = menu.getByRole("button", {
      name: messages.groups.standard,
      exact: true,
    });
    const personalHeading = menu.getByRole("button", {
      name: messages.groups.personal,
      exact: true,
    });
    const standardOption = menu.locator(
      `[data-deck-value="${PRODUCT_DEFAULT_RUNNER_SNAPSHOT_ID}"]`,
    );
    const personalOption = menu.locator(
      `[data-deck-value="local:${personalDeck.deckId}"]`,
    );
    await expect(standardOption).toHaveAttribute("aria-pressed", "true");
    await expect(personalOption.locator("svg").first()).toHaveClass(
      /lucide-user-round/,
    );
    await standardHeading.click();
    await expect(standardHeading).toHaveAttribute("aria-expanded", "false");
    await expect(standardOption).toBeHidden();
    await expect(personalOption).toBeVisible();
    await personalHeading.click();
    await expect(personalOption).toBeHidden();
    await expect(trigger).toHaveText(original);
    await personalHeading.click();
    await personalOption.click();
    await expect(menu).toBeHidden();
    await expect(trigger).toContainText(personalDeck.name);
    await expect(trigger.locator("svg").first()).toHaveClass(
      /lucide-user-round/,
    );
    await expect(trigger).toBeFocused();
    await trigger.press("ArrowDown");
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
      .getByRole("button", { name: messages.groups.personal, exact: true })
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
    await page.getByTestId("play-mode-human-vs-human").click();
    await expect(menu).toBeHidden();
    await expect(slot.locator(".deckSlotTrigger")).toContainText(
      messages.randomStandard.split("{side}")[1]!.trim(),
    );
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
    slot.getByText(de.Decks.selection.noPersonalDecks),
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
  const joinUrl = await createHumanVsHumanLobby(page, "deck-groups-host-join");
  const joinContext = await browser.newContext();
  try {
    await joinHumanVsHumanLobby(await joinContext.newPage(), joinUrl);
    await expect(page.getByTestId("start-lobby")).toBeVisible();
  } finally {
    await joinContext.close();
  }
});
