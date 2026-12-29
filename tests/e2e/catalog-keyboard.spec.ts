import { expect, test, type Locator, type Page } from "@playwright/test";

async function openCatalog(page: Page) {
  await page.goto("/");
  await page
    .getByRole("button", { name: /^(Katalog|Catalog|Catalogue)$/ })
    .click();
  await expect(page.locator(".catalogItem").first()).toBeVisible();
  return page.locator(".catalogItem");
}

test("catalog opens the list and selected preview while the text index and detail are still loading", async ({
  page,
}) => {
  let releaseTextRequests!: () => void;
  const textRequestsHeld = new Promise<void>((resolve) => {
    releaseTextRequests = resolve;
  });
  await page.route(
    (url) =>
      (url.pathname === "/api/cards/catalog/presentation" &&
        !url.searchParams.has("view")) ||
      /\/api\/cards\/catalog\/\d+$/.test(url.pathname),
    async (route) => {
      await textRequestsHeld;
      await route.continue();
    },
  );
  try {
    const items = await openCatalog(page);
    const image = page.locator(".catalogImagePreview img");
    await expect(items.first()).toHaveClass(/\bactive\b/);
    await expect(page.locator(".catalogDetailInfo")).toHaveAttribute(
      "role",
      "status",
    );
    await expect(image).toHaveAttribute("loading", "eager");
    await expect
      .poll(() => image.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBeGreaterThan(0);
    expect(
      await image.evaluate((img: HTMLImageElement) => img.naturalWidth),
    ).toBeLessThanOrEqual(480);
  } finally {
    releaseTextRequests();
  }
  await expect(page.locator(".catalogDetailInfo .catalogText")).toBeVisible();
});

test("catalog keeps the last decoded face through rapid selections", async ({
  page,
}) => {
  const items = await openCatalog(page);
  const preview = page.locator(".catalogImagePreview");
  const visible = preview.locator("img.cardImage:visible");
  await expect(visible).toHaveJSProperty("complete", true);
  await expect(preview.locator(".cardImagePending")).toHaveCount(0);
  const original = await visible.getAttribute("src");
  expect(original).toBeTruthy();

  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  const requests: string[] = [];
  await page.route("**/api/card-images/**", async (route) => {
    requests.push(route.request().url());
    if (requests.length === 1) await held;
    await route.continue();
  });
  try {
    await items.nth(1).click();
    await expect.poll(() => requests.length).toBe(1);
    await expect(preview).toHaveAttribute("aria-busy", "true");
    await expect(visible).toHaveAttribute("src", original!);
    await expect(visible).toHaveJSProperty("complete", true);
    await expectSelected(page, items.nth(1));

    await page.keyboard.press("ArrowDown");
    await expectSelected(page, items.nth(2));
    await expect.poll(() => requests.length).toBe(2);
    await expect(preview).toHaveAttribute("aria-busy", "false");
    await expect(visible).toHaveJSProperty("src", requests[1]!);
  } finally {
    release();
  }
  await expect(preview.locator(".card")).toHaveCount(1);
  await expect(visible).toHaveJSProperty("src", requests[1]!);
});

async function expectSelected(page: Page, item: Locator) {
  await expect(item).toBeFocused();
  await expect(item).toHaveClass(/\bactive\b/);
  await expect(page.locator(".catalogList > .catalogItem.active")).toHaveCount(
    1,
  );
  // The list border can clip a fraction of a pixel at the final row.
  await expect(item).toBeInViewport({ ratio: 0.99 });
  await expect(page.locator(".catalogDetail h3")).toHaveText(
    (await item.locator("strong").innerText()).trim(),
  );
}

test("catalog keyboard selection follows focus and scrolls at both list ends", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const items = await openCatalog(page);
  expect(await items.count()).toBeGreaterThan(3);
  await items.nth(1).click();
  await expectSelected(page, items.nth(1));

  await page.keyboard.press("ArrowDown");
  await expectSelected(page, items.nth(2));
  await page.keyboard.press("ArrowUp");
  await expectSelected(page, items.nth(1));

  await page.keyboard.press("End");
  await expectSelected(page, items.last());
  expect(
    await page.locator(".catalogList").evaluate((list) => list.scrollTop),
  ).toBeGreaterThan(0);
  await page.keyboard.press("ArrowDown");
  await expectSelected(page, items.last());

  await page.keyboard.press("Home");
  await expectSelected(page, items.first());
  await page.keyboard.press("ArrowUp");
  await expectSelected(page, items.first());
  await page.keyboard.press("Enter");
  await expectSelected(page, items.first());
  await page.keyboard.press("Space");
  await expectSelected(page, items.first());
});

test("catalog navigation uses filtered results and leaves search keys alone", async ({
  page,
}) => {
  const items = await openCatalog(page);
  const allCount = await items.count();
  const search = page.locator("#catalogSearch");
  const results = page.waitForResponse((response) => {
    const url = new URL(response.url());
    return (
      url.pathname === "/api/cards/catalog/presentation" &&
      url.searchParams.get("view") === "browse" &&
      url.searchParams.get("q") === "Wall"
    );
  });
  await search.fill("Wall");
  await results;
  await expect(items.first()).toBeVisible();
  await expect.poll(() => items.count()).toBeLessThan(allCount);
  expect(await items.count()).toBeGreaterThan(2);

  await items.nth(1).click();
  await page.keyboard.press("End");
  await expectSelected(page, items.last());
  await page.keyboard.press("Home");
  await expectSelected(page, items.first());
  await page.keyboard.press("ArrowDown");
  await expectSelected(page, items.nth(1));

  const selectedTitle = await items.nth(1).locator("strong").innerText();
  await search.focus();
  await page.keyboard.press("Home");
  await expect(search).toBeFocused();
  expect(
    await search.evaluate((input: HTMLInputElement) => input.selectionStart),
  ).toBe(0);
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowUp");
  await page.keyboard.press("ArrowDown");
  await expect(search).toBeFocused();
  await expect(search).toHaveValue("Wall");
  expect(
    await search.evaluate((input: HTMLInputElement) => input.selectionStart),
  ).toBe(4);
  await expect(page.locator(".catalogItem.active strong")).toHaveText(
    selectedTitle,
  );
});

async function openCardDecks(page: Page, failLibrary = false) {
  const deck = {
    deckVersion: "1",
    side: "runner",
    identityCardId: 587,
    cardPoolSnapshotId: "catalog-test",
    formatProfileId: "unlimited",
    createdAt: "2026-12-09",
    updatedAt: "2026-12-09",
  };
  await page.route("**/api/decks/library", (route) =>
    route.fulfill({
      status: failLibrary ? 500 : 200,
      contentType: "application/json",
      body: JSON.stringify(
        failLibrary
          ? { error: { code: "deck_library_read_failed" } }
          : {
              decks: [
                {
                  ...deck,
                  deckId: "catalog-three",
                  name: "Katalogprobe Drei",
                  cards: [{ cardId: 630, quantity: 3 }],
                },
                {
                  ...deck,
                  deckId: "catalog-one",
                  name: "Katalogprobe Eins",
                  cards: [{ cardId: 630, quantity: 1 }],
                },
              ],
              storagePath: "test",
            },
      ),
    }),
  );
  await openCatalog(page);
  await page.locator("#catalogSearch").fill("Wedge");
  await expect(page.locator(".catalogDetail h3")).toContainText(/Wedge|Keil/);
  const button = page.getByRole("button", {
    name: /Decks mit dieser Karte|Decks containing this card|Decks contenant cette carte/,
  });
  await button.click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return { button, dialog };
}

test("card deck dialog shows real library quantities and restores focus on Escape and close", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1920, height: 1080 });
  const { button, dialog } = await openCardDecks(page);
  await expect(
    dialog
      .getByRole("row", { name: /Katalogprobe Drei/ })
      .getByRole("cell")
      .last(),
  ).toHaveText("3");
  await expect(
    dialog
      .getByRole("row", { name: /Katalogprobe Eins/ })
      .getByRole("cell")
      .last(),
  ).toHaveText("1");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(button).toBeFocused();
  await button.click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Schließen|Close|Fermer/ })
    .click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(button).toBeFocused();
});

test("card deck dialog reports an incomplete library instead of showing an empty or partial result", async ({
  page,
}) => {
  const { dialog } = await openCardDecks(page, true);
  await expect(dialog.getByRole("alert")).toBeVisible();
  await expect(dialog.locator("table")).toHaveCount(0);
});
