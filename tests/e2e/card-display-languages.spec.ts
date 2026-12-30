import { expect, test, type Page } from "@playwright/test";
import {
  CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
  CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
  CARD_SIZE_SETTINGS_STORAGE_KEY,
} from "../../apps/web/lib/storage-keys";
import { BASE_URL, waitForMatchStartPreferences } from "./helpers/match-flow";

async function openDisplaySettings(page: Page) {
  await page.getByRole("button", { name: "Optionen", exact: true }).click();
  await page.getByRole("tab", { name: "Karten", exact: true }).click();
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
  await waitForMatchStartPreferences(page);
  await page.getByRole("button", { name: "Decks", exact: true }).click();
  await page
    .getByRole("button", { name: "Neues Runner-Deck", exact: true })
    .click();
  await page.getByTestId("deck-library-filter-toggle").click();
  await page.getByTestId("deck-editor-card-pool-maintenance-window").check();
  await page
    .getByPlaceholder("Titel, Regeltext, Typ, Subtyp")
    .fill("Hot-Plug Bay");
  const card = page.locator(".deckLibraryCard").filter({
    hasText:
      settings.card === "de"
        ? "Wechselschacht"
        : settings.card === "fr"
          ? "Baie de branchement à chaud"
          : "Hot-Plug Bay",
  });
  await expect(card).toHaveCount(1);
  return card;
}

test("Kartensprache und Tooltip-Sprache bleiben unabhängig und werden gespeichert", async ({
  page,
}, testInfo) => {
  await page.goto(BASE_URL);
  await waitForMatchStartPreferences(page);
  await openDisplaySettings(page);
  const cards = page.getByRole("combobox", {
    name: "Sprache der Karten",
    exact: true,
  });
  const tooltips = page.getByRole("combobox", {
    name: "Vorschausprache",
    exact: true,
  });
  const imageSource = page.getByRole("combobox", {
    name: "Bevorzugte Bildquelle",
    exact: true,
  });
  await expect(imageSource).toHaveValue("netgrid");
  for (const source of ["netgrid", "personal"]) {
    await expect(imageSource.locator(`option[value="${source}"]`)).toHaveCount(1);
  }
  await imageSource.selectOption("personal");
  await expect(imageSource).toHaveValue("personal");
  for (const language of ["en", "de", "fr"]) {
    await expect(cards.locator(`option[value="${language}"]`)).toHaveCount(1);
    await expect(tooltips.locator(`option[value="${language}"]`)).toHaveCount(1);
  }
  await expect(tooltips).toBeEnabled();
  await cards.selectOption("en");
  await tooltips.selectOption("de");
  const cardBounds = await cards.boundingBox();
  const badgeBounds = await page
    .locator(".cardImageSkinControls .optionSwitch")
    .boundingBox();
  if (!cardBounds || !badgeBounds)
    throw new Error("Karteneinstellungen sind nicht sichtbar.");
  // Both a row and a stacked layout must keep the controls separate.
  expect(
    cardBounds.x + cardBounds.width <= badgeBounds.x ||
    badgeBounds.x + badgeBounds.width <= cardBounds.x ||
    cardBounds.y + cardBounds.height <= badgeBounds.y ||
    badgeBounds.y + badgeBounds.height <= cardBounds.y,
  ).toBe(true);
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
  await waitForMatchStartPreferences(page);
  await openDisplaySettings(page);
  await expect(cards).toHaveValue("en");
  await expect(imageSource).toHaveValue("personal");
  await expect(tooltips).toHaveValue("de");
  await page.locator(".optionsHeaderLocaleSelect select").selectOption("en");
  await expect(
    page.getByRole("combobox", { name: "Language of cards", exact: true }),
  ).toHaveValue("en");
  await expect(
    page.getByRole("combobox", { name: "Preview language", exact: true }),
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
    expect(cardSrc?.includes("skin=fr")).toBe(scenario.card === "fr");
    await card.hover();
    const tooltipImage = page.locator("body > .cardTooltip img");
    await expect(tooltipImage).toBeVisible();
    const tooltipSrc = await tooltipImage.getAttribute("src");
    expect(tooltipSrc?.includes("skin=de")).toBe(scenario.tooltip === "de");
    expect(tooltipSrc?.includes("skin=fr")).toBe(scenario.tooltip === "fr");
  });
}

for (const mode of ["enhanced", "simple"]) {
  for (const language of ["de", "fr"]) {
    test(`${mode}-Tooltip verwendet ${language} für den Regeltext`, async ({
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
          ? "+1 maximale Handgröße."
          : "+1 à la taille maximale de votre main.",
      );
      await expect(tooltip).toContainText(
        language === "de" ? "Wechselschacht" : "Baie de branchement à chaud",
      );
      await expect(tooltip.locator("img")).toHaveCount(0);
    });
  }
}

for (const mode of ["image", "enhanced", "simple"] as const) {
  test(`Katalogkarte übernimmt den ${mode}-Spieltooltip und seine Einstellungen`, async ({
    page,
  }) => {
    await page.addInitScript(
      ({ imageKey, tooltipKey, scaleKey, mode }) => {
        localStorage.setItem(
          imageKey,
          JSON.stringify({ cardLanguage: "en", showSetBadges: true }),
        );
        localStorage.setItem(
          tooltipKey,
          JSON.stringify({ language: "de", mode, hoverOpenDelayMs: 300 }),
        );
        localStorage.setItem(scaleKey, JSON.stringify({ tooltipPercent: 150 }));
      },
      {
        imageKey: CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
        tooltipKey: CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
        scaleKey: CARD_SIZE_SETTINGS_STORAGE_KEY,
        mode,
      },
    );
    await page.route("**/api/card-images/**", (route) =>
      route.fulfill({
        contentType: "image/svg+xml",
        body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="140"><rect width="100" height="140" fill="#224466"/></svg>',
      }),
    );
    await page.goto(BASE_URL);
    await page.getByRole("button", { name: "Katalog", exact: true }).click();
    await page.locator("#catalogSearch").fill("Hot-Plug Bay");
    await page
      .locator(".catalogItem")
      .filter({ hasText: "Hot-Plug Bay" })
      .click();
    const card = page.locator(".catalogImagePreview .card");
    await expect(card).toBeVisible();
    await expect(card.locator("img")).not.toHaveAttribute("src", /skin=de/);
    await expect(card.locator("img")).toHaveAttribute("src", /variant=preview/);
    await expect(card).not.toHaveAttribute("title");
    await card.hover();
    const tooltip = page.locator("body > .cardTooltip");
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveClass(new RegExp(`mode-${mode}`));
    await expect(tooltip).toBeInViewport({ ratio: 1 });
    await expect
      .poll(async () => {
        const bounds = await tooltip.boundingBox();
        if (!bounds) throw new Error("catalog_tooltip_bounds_missing");
        return (
          bounds.y >= 15 &&
          bounds.y + bounds.height <= page.viewportSize()!.height - 15
        );
      })
      .toBe(true);
    if (mode === "image") {
      await expect(tooltip.locator("img")).toHaveAttribute("src", /skin=de/);
      expect((await tooltip.boundingBox())!.width).toBeCloseTo(330, 0);
    } else {
      await expect(tooltip).toContainText("Wechselschacht");
      await expect(tooltip).toContainText("+1 maximale Handgröße.");
      await expect(tooltip.locator("img")).toHaveCount(0);
      await expect(tooltip.locator(".cardTooltipStats")).toHaveCount(
        mode === "enhanced" ? 1 : 0,
      );
    }
    await page.mouse.move(0, 0);
    await expect(tooltip).toHaveCount(0);
    await page.keyboard.press("Tab");
    await card.focus();
    await expect(tooltip).toBeVisible();
    await page.keyboard.press("Tab");
    await expect(tooltip).toHaveCount(0);
    await card.dblclick();
    await expect(tooltip).toHaveClass(/pinned/);
    await page.mouse.move(0, 0);
    await expect(tooltip).toBeVisible();
    await tooltip.click();
    await expect(tooltip).toHaveCount(0);
  });
}

test("Ein fehlendes NETGRID-Bild im eigenen Set bleibt auch nach Quellenwechsel eine Textkarte", async ({
  page,
}) => {
  await page.addInitScript(
    ({ imageKey, tooltipKey }) => {
      localStorage.setItem(
        imageKey,
        JSON.stringify({
          cardLanguage: "en",
          cardImageSourcePreference: "netgrid",
        }),
      );
      localStorage.setItem(
        tooltipKey,
        JSON.stringify({
          language: "de",
          mode: "enhanced",
          hoverOpenDelayMs: 300,
        }),
      );
    },
    {
      imageKey: CARD_IMAGE_SKIN_SETTINGS_STORAGE_KEY,
      tooltipKey: CARD_TOOLTIP_SETTINGS_STORAGE_KEY,
    },
  );
  await page.route("**/api/card-images/**", (route) =>
    new URL(route.request().url()).searchParams.get("source") === "netgrid"
      ? route.fulfill({ status: 404 })
      : route.fulfill({
          contentType: "image/svg+xml",
          body: '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="140"><rect width="100" height="140" fill="#224466"/></svg>',
        }),
  );
  await page.goto(BASE_URL);
  await page.getByRole("button", { name: "Katalog", exact: true }).click();
  await page.locator("#catalogSearch").fill("Hot-Plug Bay");
  await page
    .locator(".catalogItem")
    .filter({ hasText: "Hot-Plug Bay" })
    .click();
  const card = page.locator(".catalogImagePreview .card");
  await expect(card).toHaveClass(/textCard/);
  await expect(card).toContainText("Hot-Plug Bay");
  await expect(card).toContainText("+1 maximum hand size.");
  await expect(card.locator("img")).toHaveCount(0);
  await card.hover();
  await expect(page.getByRole("tooltip")).toContainText("Wechselschacht");
  await page.mouse.move(0, 0);
  await openDisplaySettings(page);
  await page
    .getByRole("combobox", { name: "Bevorzugte Bildquelle", exact: true })
    .selectOption("personal");
  await page.getByRole("button", { name: "Katalog", exact: true }).click();
  await expect(card).toHaveClass(/textCard/);
  await expect(card.locator("img")).toHaveCount(0);
});
