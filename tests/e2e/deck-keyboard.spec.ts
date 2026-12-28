import { expect, test, type Locator, type Page } from "@playwright/test";

async function openDeckEditor(page: Page) {
  const decks = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === "/api/decks/library" &&
      response.request().method() === "GET" &&
      response.ok(),
  );
  await page.goto("/");
  await (await decks).finished();
  await page.getByRole("button", { name: "Deck-Editor", exact: true }).click();
  await page
    .getByRole("button", { name: "Neues Runner-Deck", exact: true })
    .click();
  const cards = page.locator(".deckLibraryCard");
  await expect(cards.first()).toBeVisible();
  expect(await cards.count()).toBeGreaterThan(3);
  return cards;
}

async function expectSelected(page: Page, card: Locator) {
  await expect(card).toBeFocused();
  await expect(card).toHaveClass(/\bselected\b/);
  await expect(card).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator(".deckBuilderPreviewText > strong")).toHaveText(
    (await card.locator(".deckBuilderCardText > strong").innerText()).trim(),
  );
}

test("card library follows arrow and boundary keys, including filtered results", async ({
  page,
}) => {
  const cards = await openDeckEditor(page);
  const allCount = await cards.count();
  await cards.nth(1).locator(".deckBuilderCardText > strong").click();
  await page.mouse.move(0, 0);
  await expectSelected(page, cards.nth(1));
  await page.keyboard.press("ArrowDown");
  await expectSelected(page, cards.nth(2));
  await page.keyboard.press("ArrowUp");
  await expectSelected(page, cards.nth(1));
  await page.keyboard.press("End");
  await expectSelected(page, cards.last());
  await page.keyboard.press("ArrowDown");
  await expectSelected(page, cards.last());
  await page.keyboard.press("Home");
  await expectSelected(page, cards.first());
  await page.keyboard.press("ArrowUp");
  await expectSelected(page, cards.first());
  await expect(page.locator(".deckListCard")).toHaveCount(0);

  await page.getByTestId("deck-library-filter-toggle").click();
  const search = page.getByPlaceholder("Titel, Regeltext, Typ, Subtyp");
  await search.fill("virus");
  await expect.poll(() => cards.count()).toBeLessThan(allCount);
  expect(await cards.count()).toBeGreaterThan(2);
  await search.press("Home");
  expect(
    await search.evaluate((input: HTMLInputElement) => input.selectionStart),
  ).toBe(0);
  await search.press("End");
  await expect(search).toBeFocused();
  expect(
    await search.evaluate((input: HTMLInputElement) => input.selectionStart),
  ).toBe(5);

  await cards.nth(1).focus();
  await page.keyboard.press("End");
  await expectSelected(page, cards.last());
  await page.keyboard.press("Home");
  await expectSelected(page, cards.first());
  await expect(page.locator(".deckListCard")).toHaveCount(0);
});

test("deck list skips group headings and keeps quantities independent of navigation", async ({
  page,
}) => {
  const library = await openDeckEditor(page);
  const count = await library.count();
  for (const index of [0, Math.floor(count / 2), count - 1]) {
    await library.nth(index).locator(".deckQtyButton").last().focus();
    await page.keyboard.press("Enter");
  }
  const cards = page.locator(".deckListCard");
  await expect(cards).toHaveCount(3);
  expect(await page.locator(".deckCardGroup").count()).toBeGreaterThan(1);
  await cards.nth(1).locator(".deckBuilderCardText > strong").click();
  await page.mouse.move(0, 0);
  await expectSelected(page, cards.nth(1));
  await page.keyboard.press("ArrowDown");
  await expectSelected(page, cards.nth(2));
  await page.keyboard.press("ArrowUp");
  await expectSelected(page, cards.nth(1));
  await page.keyboard.press("Home");
  await expectSelected(page, cards.first());
  await page.keyboard.press("ArrowUp");
  await expectSelected(page, cards.first());
  await page.keyboard.press("End");
  await expectSelected(page, cards.last());
  await page.keyboard.press("ArrowDown");
  await expectSelected(page, cards.last());
  await expect(cards.locator("output")).toHaveText(["1", "1", "1"]);

  const increase = cards.first().locator(".deckQtyButton").nth(1);
  await increase.focus();
  await page.keyboard.press("ArrowDown");
  await expect(increase).toBeFocused();
  await expect(cards.locator("output")).toHaveText(["1", "1", "1"]);
  await page.keyboard.press("Enter");
  await expect(cards.locator("output")).toHaveText(["2", "1", "1"]);
});

test("table card library uses the same keyboard selection without adding cards", async ({
  page,
}) => {
  await openDeckEditor(page);
  await page.locator(".deckTableEnterButton").click();
  const cards = page.locator(".deckTableLibraryCard");
  await expect(cards.first()).toBeVisible();
  await cards.nth(1).focus();
  await page.keyboard.press("ArrowDown");
  await expect(cards.nth(2)).toBeFocused();
  await expect(cards.nth(2)).toHaveClass(/\bselected\b/);
  await page.keyboard.press("ArrowUp");
  await expect(cards.nth(1)).toBeFocused();
  await expect(cards.nth(1)).toHaveClass(/\bselected\b/);
  await page.keyboard.press("End");
  await expect(cards.last()).toBeFocused();
  await expect(cards.last()).toHaveClass(/\bselected\b/);
  await expect(cards.last()).toBeInViewport({ ratio: 0.99 });
  await page.keyboard.press("Home");
  await expect(cards.first()).toBeFocused();
  await expect(cards.first()).toHaveClass(/\bselected\b/);
  await expect(page.locator(".deckTableCard")).toHaveCount(0);
});
