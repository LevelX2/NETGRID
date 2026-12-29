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
  // The card type shown in the library is also the visible deck group.
  // Choose across real groups rather than sampling presumed catalog positions.
  const groups = await library
    .locator(".deckBuilderCardText > span")
    .allTextContents();
  const nextGroup = groups.findIndex((group) => group !== groups[0]);
  expect(nextGroup).toBeGreaterThan(0);
  const extraCard = groups.findIndex(
    (_, index) => index !== 0 && index !== nextGroup,
  );
  expect(extraCard).toBeGreaterThan(0);
  for (const index of [0, nextGroup, extraCard]) {
    const add = library.nth(index).getByRole("button", {
      name: /hinzufügen$|^Add |^Ajouter /i,
    });
    await add.press("Enter");
  }

  const cards = page.locator(".deckListCard");
  await expect(cards).toHaveCount(3);
  const beforeHeading = page
    .locator(
      ".deckCardList > .deckListCard:has(+ .deckCardGroup + .deckListCard)",
    )
    .first();
  const afterHeading = page
    .locator(".deckCardList > .deckListCard + .deckCardGroup + .deckListCard")
    .first();
  await expect(beforeHeading).toBeVisible();
  await expect(afterHeading).toBeVisible();
  const quantities = cards.locator("output");
  async function expectNavigation(card: Locator) {
    await expectSelected(page, card);
    await expect(quantities).toHaveText(["1", "1", "1"]);
  }

  await beforeHeading.locator(".deckBuilderCardText > strong").click();
  await page.mouse.move(0, 0);
  await expectNavigation(beforeHeading);
  await page.keyboard.press("ArrowDown");
  await expectNavigation(afterHeading);
  await page.keyboard.press("ArrowUp");
  await expectNavigation(beforeHeading);
  await page.keyboard.press("Home");
  await expectNavigation(cards.first());
  await page.keyboard.press("ArrowUp");
  await expectNavigation(cards.first());
  await page.keyboard.press("End");
  await expectNavigation(cards.last());
  await page.keyboard.press("ArrowDown");
  await expectNavigation(cards.last());

  const increase = cards.first().getByRole("button", {
    name: /erhöhen$|^Increase |^Augmenter /i,
  });
  await increase.focus();
  await page.keyboard.press("ArrowDown");
  await expect(increase).toBeFocused();
  await expect(quantities).toHaveText(["1", "1", "1"]);
  await page.keyboard.press("Enter");
  await expect(quantities).toHaveText(["2", "1", "1"]);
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
