import { expect, test, type Locator } from "@playwright/test";
import { SELECTABLE_CARD_SETS } from "../../packages/shared/src/card-sets";
import de from "../../apps/web/messages/de.json" with { type: "json" };
import en from "../../apps/web/messages/en.json" with { type: "json" };
import fr from "../../apps/web/messages/fr.json" with { type: "json" };
import { BASE_URL } from "./helpers/match-flow";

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
    await context.addCookies([
      { name: "netgrid.locale", value: locale, url: BASE_URL },
    ]);
    await page.setViewportSize({ width: 320, height: 900 });
    await page.goto(BASE_URL);
    await expect(page.getByTestId("setup-screen")).toBeVisible({
      timeout: 45_000,
    });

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
    await expect(disclosure.locator("summary")).toContainText("1");
    await expectContained(matchPicker, 320);
    await page.reload();
    await expect(disclosure.locator("summary")).toContainText("1");
    await disclosure.locator("summary").click();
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
