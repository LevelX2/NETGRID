import { expect, test, type Page } from "@playwright/test";
import {
  CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
  CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
} from "../../apps/web/lib/storage-keys";
import { BASE_URL } from "./helpers/match-flow";

async function openDisplaySettings(page: Page) {
  await page.getByRole("button", { name: "Optionen", exact: true }).click();
  await page.getByRole("tab", { name: "Darstellung", exact: true }).click();
}

async function openDeckCard(
  page: Page,
  settings: { card: string; tooltip: string; mode: string },
) {
  await page.addInitScript(
    ({ settings, imageKey, tooltipKey }) => {
      localStorage.setItem(
        imageKey,
        JSON.stringify({ cardLanguage: settings.card, showSetBadges: true }),
      );
      localStorage.setItem(
        tooltipKey,
        JSON.stringify({
          language: settings.tooltip,
          mode: settings.mode,
          hoverOpenDelayMs: 300,
        }),
      );
    },
    {
      settings,
      imageKey: CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
      tooltipKey: CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
    },
  );
  // Synthetic art keeps this UI contract independent of private local assets.
  await page.route("**/api/card-images/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="140"><rect width="100" height="140" fill="#224466"/></svg>',
    }),
  );
  const presentations = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/cards/catalog/presentation" &&
      response.ok(),
  );
  await page.goto(BASE_URL);
  await (await presentations).finished();
  await page.getByRole("button", { name: "Deck-Editor", exact: true }).click();
  await page
    .getByRole("button", { name: "Neues Runner-Deck", exact: true })
    .click();
  await page.locator(".deckLibraryFilterButton").click();
  await page.getByTestId("deck-editor-card-pool-maintenance-window").check();
  await page
    .getByPlaceholder("Titel, Regeltext, Typ, Subtyp")
    .fill("Hot-Plug Bay");
  const card = page
    .locator(".deckLibraryCard")
    .filter({ hasText: "Hot-Plug Bay" });
  await expect(card).toHaveCount(1);
  return card;
}

test("Kartensprache und Tooltip-Sprache bleiben unabhängig und werden gespeichert", async ({
  page,
}, testInfo) => {
  await page.goto(BASE_URL);
  await openDisplaySettings(page);
  const cards = page.getByRole("combobox", {
    name: "Sprache der Karten",
    exact: true,
  });
  const tooltips = page.getByRole("combobox", {
    name: "Sprache der Tooltips",
    exact: true,
  });
  const imageSource = page.getByRole("combobox", {
    name: "Bevorzugte Bildquelle",
    exact: true,
  });
  await expect(imageSource).toHaveValue("netgrid");
  await expect(imageSource.locator("option")).toHaveCount(2);
  await imageSource.selectOption("personal");
  await expect(cards.locator("option")).toHaveCount(3);
  await expect(tooltips.locator("option")).toHaveCount(3);
  await expect(tooltips).toBeEnabled();
  await cards.selectOption("en");
  await tooltips.selectOption("de");
  const cardBounds = await cards.boundingBox();
  const badgeBounds = await page
    .locator(".cardImageSkinControls .deckBuilderToggle")
    .boundingBox();
  if (!cardBounds || !badgeBounds)
    throw new Error("Karteneinstellungen sind nicht sichtbar.");
  expect(cardBounds.x + cardBounds.width).toBeLessThanOrEqual(badgeBounds.x);
  await page.screenshot({
    path: testInfo.outputPath("card-language-settings.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 480, height: 900 });
  await expect(cards).toBeVisible();
  await expect(imageSource).toBeVisible();
  await expect(tooltips).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(480);
  await page.screenshot({
    path: testInfo.outputPath("card-language-settings-narrow.png"),
    fullPage: true,
  });
  await page.reload();
  await openDisplaySettings(page);
  await expect(cards).toHaveValue("en");
  await expect(imageSource).toHaveValue("personal");
  await expect(tooltips).toHaveValue("de");
  await page.locator(".optionsHeaderLocaleSelect select").selectOption("en");
  await expect(
    page.getByRole("combobox", { name: "Language of cards", exact: true }),
  ).toHaveValue("en");
  await expect(
    page.getByRole("combobox", { name: "Language of tooltips", exact: true }),
  ).toHaveValue("de");
  await expect(page.locator(".optionsHeaderLocaleSelect select")).toHaveValue(
    "en",
  );
});

for (const scenario of [
  { card: "en", tooltip: "de" },
  { card: "de", tooltip: "en" },
  { card: "fr", tooltip: "fr" },
]) {
  test(`Kartenbild ${scenario.card} und Tooltip-Bild ${scenario.tooltip} wählen ihre Fassung unabhängig`, async ({
    page,
  }) => {
    const card = await openDeckCard(page, { ...scenario, mode: "image" });
    const cardImage = card.locator(".deckCardThumb img");
    const cardSrc = await cardImage.getAttribute("src");
    expect(cardSrc?.includes("skin=de")).toBe(scenario.card === "de");
    expect(cardSrc).not.toContain("skin=fr");
    await card.hover();
    const tooltipImage = page.locator("body > .cardTooltip img");
    await expect(tooltipImage).toBeVisible();
    const tooltipSrc = await tooltipImage.getAttribute("src");
    expect(tooltipSrc?.includes("skin=de")).toBe(scenario.tooltip === "de");
    expect(tooltipSrc).not.toContain("skin=fr");
  });
}

for (const mode of ["enhanced", "simple"]) {
  for (const language of ["de", "fr"]) {
    test(`${mode}-Tooltip verwendet ${language} oder die englische Ersatzanzeige`, async ({
      page,
    }) => {
      const card = await openDeckCard(page, {
        card: "en",
        tooltip: language,
        mode,
      });
      await card.hover();
      const tooltip = page.locator("body > .cardTooltip");
      await expect(tooltip).toBeVisible();
      await expect(tooltip).toContainText(
        language === "de"
          ? "Deine maximale Handgröße"
          : "Your maximum hand size",
      );
      await expect(tooltip).toContainText(
        language === "de" ? "Wechselschacht" : "Hot-Plug Bay",
      );
      await expect(tooltip.locator("img")).toHaveCount(0);
    });
  }
}
