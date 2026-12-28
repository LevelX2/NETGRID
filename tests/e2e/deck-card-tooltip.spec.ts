import { expect, test, type Page } from "@playwright/test";
import { CARD_TOOLTIP_SETTINGS_STORAGE_KEY } from "../../apps/web/lib/storage-keys";
import { BASE_URL } from "./helpers/match-flow";

async function openDeckEditor(page: Page) {
  await page.addInitScript((key) => {
    localStorage.setItem(
      key,
      JSON.stringify({ mode: "enhanced", hoverOpenDelayMs: 300 }),
    );
  }, CARD_TOOLTIP_SETTINGS_STORAGE_KEY);
  const initialDecks = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/decks/library" &&
      response.request().method() === "GET" &&
      response.ok(),
  );
  await page.goto(BASE_URL);
  await (await initialDecks).finished();
  await page.getByRole("button", { name: "Deck-Editor", exact: true }).click();
  await page
    .getByRole("button", { name: "Neues Runner-Deck", exact: true })
    .click();
  await page.getByTestId("deck-library-filter-toggle").click();
  await page.getByPlaceholder("Titel, Regeltext, Typ, Subtyp").fill("Afreet");
  const card = page.locator(".deckLibraryCard").filter({ hasText: "Afreet" });
  await expect(card).toHaveCount(1);
  return card;
}

test("Deckeditor zeigt Hover-Tooltips über Listen und heftet genau eine Kartenansicht an", async ({
  page,
}) => {
  const libraryCard = await openDeckEditor(page);
  const tooltip = page.locator("body > .cardTooltip");
  await libraryCard.hover();
  await expect(tooltip).toBeVisible();
  await expect(tooltip).toContainText("hosting capacity");
  await expect(tooltip).not.toHaveClass(/pinned/);
  const bounds = await tooltip.boundingBox();
  if (!bounds) throw new Error("Karten-Tooltip hat keine sichtbare Fläche.");
  expect(
    await page.evaluate(
      ({ x, y }) =>
        Boolean(document.elementFromPoint(x, y)?.closest('[role="tooltip"]')),
      { x: bounds.x + 12, y: bounds.y + 12 },
    ),
  ).toBe(true);

  await libraryCard.locator(".deckCardThumb").dblclick();
  await expect(tooltip).toHaveClass(/pinned/);
  await page.mouse.move(0, 0);
  await expect(tooltip).toBeVisible();
  await tooltip.click();
  await expect(tooltip).toHaveCount(0);

  await libraryCard.getByRole("button", { name: "Afreet hinzufügen" }).click();
  const deckCard = page.locator(".deckListCard").filter({ hasText: "Afreet" });
  await expect(deckCard).toBeVisible();
  expect(await deckCard.getAttribute("aria-describedby")).not.toBe(
    await libraryCard.getAttribute("aria-describedby"),
  );
  await libraryCard.locator(".deckCardThumb").dblclick();
  await expect(tooltip).toHaveClass(/pinned/);
  await deckCard.locator(".deckCardThumb").dblclick();
  await expect(tooltip).toHaveCount(1);
  await expect(tooltip).toHaveAttribute(
    "id",
    (await deckCard.getAttribute("aria-describedby"))!,
  );
  await expect(tooltip).toHaveClass(/pinned/);
  await page.keyboard.press("Escape");
  await expect(tooltip).toHaveCount(0);

  await deckCard.focus();
  await page.keyboard.press("Enter");
  await expect(tooltip).toHaveClass(/pinned/);
  await page.keyboard.press("Enter");
  await expect(tooltip).toHaveCount(0);
});

test("Deck-Tisch öffnet Kartenansichten ohne die Deckmenge durch Doppelklick zu ändern", async ({
  page,
}) => {
  const libraryCard = await openDeckEditor(page);
  await libraryCard.getByRole("button", { name: "Afreet hinzufügen" }).click();
  await page.locator(".deckTableEnterButton").click();
  const tableCard = page.locator(".deckTableCard");
  const tableLibraryCard = page.locator(".deckTableLibraryCard");
  const tooltip = page.locator("body > .cardTooltip");
  await expect(tableCard).toHaveCount(1);
  await tableCard.locator(".deckCardThumb").hover();
  await expect(tooltip).toBeVisible();
  await tableCard.locator(".deckCardThumb").dblclick();
  await expect(tooltip).toHaveClass(/pinned/);
  await page.mouse.move(0, 0);
  await expect(tooltip).toBeVisible();
  await page.locator(".deckTableBoardHeader h3").click();
  await expect(tooltip).toHaveCount(0);

  await tableLibraryCard.locator(".deckCardThumb").dblclick();
  await expect(tooltip).toHaveClass(/pinned/);
  await expect(tableCard).toHaveCount(1);
  await expect(tableLibraryCard.locator("b")).toHaveText("x1");
  await tableLibraryCard.locator(".deckCardThumb").dblclick();
  await expect(tooltip).toHaveCount(0);
  await expect(tableCard).toHaveCount(1);
});

test("Deckeditor heftet die Kartenansicht auch durch doppeltes Antippen an", async ({
  browser,
}) => {
  const context = await browser.newContext({
    hasTouch: true,
    viewport: { width: 1024, height: 768 },
  });
  try {
    const page = await context.newPage();
    const libraryCard = await openDeckEditor(page);
    const thumb = libraryCard.locator(".deckCardThumb");
    await thumb.scrollIntoViewIfNeeded();
    await thumb.tap();
    await page.waitForTimeout(100);
    await thumb.tap();
    const tooltip = page.locator("body > .cardTooltip");
    await expect(tooltip).toHaveClass(/pinned/);
    await tooltip.tap();
    await expect(tooltip).toHaveCount(0);
  } finally {
    await context.close();
  }
});
