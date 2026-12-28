import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const origin = "https://deck-editor.netgrid.test";
const storageKey = "netgrid.deckEditorSelection.v1:";
const stylesheetUrl = new URL(
  "../../apps/web/app/globals.css",
  import.meta.url,
);
const stylesheet = readFileSync(stylesheetUrl, "utf8").replace(
  /@import "([^"]+)";/g,
  (_, path: string) => readFileSync(new URL(path, stylesheetUrl), "utf8"),
);
const entryStylesheet = readFileSync(
  new URL("./styles/entry.css", stylesheetUrl),
  "utf8",
);
const decks = ["runner", "corp"].map((side, index) => ({
  deckId: `editor_test_${side}`,
  deckVersion: "1.0.0",
  name: `Testdeck ${index + 1}`,
  side,
  identityCardId: side === "runner" ? 587 : 3,
  cardPoolSnapshotId: "card-snapshot-0.8",
  formatProfileId: "unlimited",
  cards: [] as { cardId: number; quantity: number }[],
  createdAt: "2026-12-23",
  updatedAt: "2026-12-23",
}));
let bundle: string;

test.beforeAll(async () => {
  const result = await build({
    stdin: {
      resolveDir: resolve("apps/web"),
      loader: "tsx",
      contents: `
        import {createRoot} from "react-dom/client";
        import {useState} from "react";
        import {IntlProvider} from "use-intl/react";
        import de from "./messages/de.json";
        import {DeckPerformanceContext} from "./features/decks/DeckPerformance";
        import {DeckEditorPanel} from "./features/decks/DeckEditorPanel";
        import {initialDeckLibraryFilters} from "./features/decks/deck-library-filters";
        import {usePersonalDeckLibrary} from "./features/decks/usePersonalDeckLibrary";
        const ignore = () => {};
        function Editor() {
          const [accountId, setAccountId] = useState(null);
          const [mode, setMode] = useState("list");
          const [filters, setFilters] = useState(initialDeckLibraryFilters);
          const library = usePersonalDeckLibrary({
            accountSession: {
              status: accountId ? "authenticated" : "guest",
              account: accountId ? {accountId} : null,
              session: accountId ? {sessionId: accountId} : null,
              csrfToken: "",
            },
            matchCardPool: {kind: "latest"}, rulesFormatId: "unlimited",
            deckTemplates: [], setNotice: ignore, confirmNotice: ignore,
            onLoadedDecks: ignore, onDraftChanged: ignore,
          });
          return <>
            <nav aria-label="Teststeuerung">
              <button onClick={() => setAccountId(null)}>Gast</button>
              <button onClick={() => setAccountId("alpha")}>Konto Alpha</button>
              <button onClick={() => setAccountId("beta")}>Konto Beta</button>
              <button onClick={() => setMode("table")}>Tischansicht</button>
              <button onClick={() => setMode("list")}>Listenansicht</button>
            </nav>
            <output data-loaded={library.localDecksLoaded}>{library.selectedLocalDeckId ?? ""}</output>
            <DeckPerformanceContext.Provider value={{standards: [],personal: library.localDecks, saved: {}, account: false}}>
            <DeckEditorPanel
              mode={mode} onModeChange={setMode}
              filters={filters} onFiltersChange={setFilters}
              localDecks={library.localDecks} selectedDeck={library.selectedDeck}
              selectedDeckDirty={library.selectedDeckDirty}
              storagePath={library.deckLibraryStoragePath} libraryReady={library.libraryReady}
              validation={null} validatedSnapshot={null}
              playableCards={[]} cardDetailsById={{}} catalogStatus="ready"
              onRetryCatalog={ignore} importText="" exportText=""
              onCreateEmpty={library.createEmptyDeck}
              onSelectDeck={library.setSelectedLocalDeckId}
              onUpdateDeck={library.updateSelectedDeck} onSave={library.saveSelectedDeck}
              onUpdateQuantity={library.updateDeckCardQuantity}
              onDuplicate={library.duplicateSelectedDeck} onDelete={library.deleteSelectedDeck}
              onValidate={ignore} onUseForMatch={ignore} onExport={library.exportSelectedDeck}
              onImportText={library.setDeckImportText} onImport={library.importLocalDeck}
            />
            </DeckPerformanceContext.Provider>
          </>;
        }
        createRoot(document.querySelector(".entryContent")).render(
          <IntlProvider locale="de" messages={de} timeZone="UTC"><Editor /></IntlProvider>
        );
      `,
    },
    bundle: true,
    write: false,
    jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' },
  });
  bundle = result.outputFiles[0]!.text;
});

async function openEditor(page: Page, personalDecks = decks) {
  await page.route(`${origin}/**`, async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname === "/")
      return route.fulfill({
        contentType: "text/html",
        body: `<html lang="de" data-theme="night" data-netgrid-server-origin="${origin}"><head><style>${stylesheet}\n${entryStylesheet}</style></head><body><main class="app"><div class="setup v07Entry"><div class="entryContent deckEntryContent workspaceSurface"></div></div></main><script src="/editor.js"></script></body></html>`,
      });
    if (url.pathname === "/editor.js")
      return route.fulfill({ contentType: "text/javascript", body: bundle });
    if (url.pathname === "/api/decks/library")
      return route.fulfill({
        json: { decks: personalDecks, storagePath: "Testbibliothek" },
      });
    if (url.pathname === "/api/account/decks")
      return route.fulfill({
        json: {
          decks: decks.map((deck) => ({
            cloudDeckId: deck.deckId,
            deckVersion: 1,
            deck,
          })),
        },
      });
    return route.fulfill({
      status: 404,
      json: { error: { code: "test_not_requested" } },
    });
  });
  await page.goto(origin);
  await expect(page.locator('output[data-loaded="true"]')).toBeAttached();
  return page.getByLabel("Deck anzeigen", { exact: false });
}

async function storedSelection(page: Page, context = "guest") {
  return page.evaluate(
    (key) => localStorage.getItem(key),
    storageKey + context,
  );
}

test("remembers a selected deck and explicit no selection through delayed reloads", async ({
  page,
}) => {
  const selection = await openEditor(page);
  await expect(selection).toHaveValue(decks[0]!.deckId);
  await selection.selectOption(decks[1]!.deckId);
  await expect.poll(() => storedSelection(page)).toBe(decks[1]!.deckId);
  await page.reload();
  await expect(selection).toHaveValue(decks[1]!.deckId);
  await selection.selectOption("");
  await expect(selection.locator("option:checked")).toHaveText(
    "Kein Deck ausgewählt",
  );
  await expect.poll(() => storedSelection(page)).toBe("");

  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  let started!: () => void;
  const requested = new Promise<void>((resolve) => {
    started = resolve;
  });
  await page.route(`${origin}/api/decks/library`, async (route) => {
    started();
    await pending;
    await route.fulfill({ json: { decks, storagePath: "Testbibliothek" } });
  });
  await page.reload();
  await requested;
  expect(await storedSelection(page)).toBe("");
  release();
  await expect(page.locator('output[data-loaded="true"]')).toBeAttached();
  await expect(selection).toHaveValue("");
  await expect(selection.locator("option")).toHaveCount(3);
  await expect(
    page.getByRole("button", { name: "Löschen", exact: true }),
  ).toHaveCount(0);
});

test("keeps guest and account selections separate", async ({ page }) => {
  const selection = await openEditor(page);
  await selection.selectOption(decks[1]!.deckId);
  await page.getByRole("button", { name: "Konto Alpha", exact: true }).click();
  await expect(selection).toHaveValue(decks[0]!.deckId);
  await selection.selectOption("");
  await expect.poll(() => storedSelection(page, "account:alpha")).toBe("");
  await page.getByRole("button", { name: "Konto Beta", exact: true }).click();
  await expect(selection).toHaveValue(decks[0]!.deckId);
  await selection.selectOption(decks[1]!.deckId);
  await expect
    .poll(() => storedSelection(page, "account:beta"))
    .toBe(decks[1]!.deckId);
  await page.getByRole("button", { name: "Konto Alpha", exact: true }).click();
  await expect(selection).toHaveValue("");
  await page.getByRole("button", { name: "Gast", exact: true }).click();
  await expect(selection).toHaveValue(decks[1]!.deckId);
});

test("missing decks and failed loads do not select a different deck", async ({
  page,
}) => {
  await page.addInitScript((key) => {
    if (localStorage.getItem(key) === null)
      localStorage.setItem(key, "missing_deck");
  }, storageKey + "guest");
  const selection = await openEditor(page);
  await expect(selection).toHaveValue("");
  await selection.selectOption(decks[1]!.deckId);
  await expect.poll(() => storedSelection(page)).toBe(decks[1]!.deckId);
  await page.route(`${origin}/api/decks/library`, (route) =>
    route.fulfill({
      status: 503,
      json: { error: { message: "test_load_failed" } },
    }),
  );
  await page.reload();
  await expect(page.locator('output[data-loaded="true"]')).toBeAttached();
  expect(await storedSelection(page)).toBe(decks[1]!.deckId);
  await page.unroute(`${origin}/api/decks/library`);
  await page.reload();
  await expect(selection).toHaveValue(decks[1]!.deckId);
});

test("keeps sorting in view and search visible across list and table", async ({
  page,
}) => {
  await openEditor(page);
  const view = page.getByTestId("deck-library-view-toggle");
  const filter = page.getByTestId("deck-library-filter-toggle");
  const sort = page.getByTestId("deck-library-sort");
  const search = page.getByPlaceholder("Titel, Regeltext, Typ, Subtyp");
  await expect(view).toBeEnabled();
  await expect(search).toBeVisible();
  await search.fill("Virus");
  await expect(sort).toBeHidden();
  await view.click();
  await sort.selectOption("cost-desc");
  await expect(search).toBeVisible();
  await filter.click();
  await expect(sort).toBeHidden();
  await expect(search).toHaveValue("Virus");
  await expect(page.getByTestId("sealed-only-available")).toHaveCount(0);
  await page.getByRole("button", { name: "Tischansicht", exact: true }).click();
  await expect(search).toHaveValue("Virus");
  await view.click();
  await expect(search).toBeVisible();
  await expect(sort).toHaveValue("cost-desc");
  await expect(page.locator(".deckTableLibraryControls")).toBeVisible();
  await view.click();
  await expect(sort).toBeHidden();
  await expect(page.locator(".deckTableLibraryControls")).toBeHidden();
  await expect(search).toBeVisible();
  await filter.click();
  await expect(search).toHaveValue("Virus");
});

test("keeps the deck table toolbar on one line and opens panels over the piles", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1800, height: 940 });
  const name = "Langes Testdeck mit vielen Karten und einem sehr langen Namen "
    .repeat(3)
    .trim();
  const selection = await openEditor(page, [
    decks[0]!,
    { ...decks[1]!, name, cards: [{ cardId: 990041, quantity: 2 }] },
  ]);
  await selection.selectOption(decks[1]!.deckId);
  await page.getByRole("button", { name: "Tischansicht", exact: true }).click();
  const bar = page.locator(".deckTableBoardHeader");
  const board = page.locator(".deckTableBoardPanel");
  const grid = page.locator(".deckTableGrid");
  const deck = bar.getByRole("button", { name });
  const view = bar.getByRole("button", { name: "Ansicht", exact: true });
  const format = bar.locator(".deckTableFormatButton");
  const popup = page.locator(".deckTablePopup");
  await expect(bar.getByRole("status")).toHaveText("Gespeichert");
  await expect(bar.locator(".deckTableSaveButton")).toHaveCount(0);
  await expect(format).toHaveAccessibleName(/Unlimited.*fehlgeschlagen/);
  await bar.locator(".deckIconTrigger").click();
  await expect(page.locator(".deckIconDialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator(".deckIconDialog")).toBeHidden();
  const top = () => grid.evaluate((node) => node.getBoundingClientRect().top);
  const start = await top();
  await deck.click();
  await expect(popup).toContainText(name);
  expect(await top()).toBe(start);
  const performance = popup.getByRole("button", { name: /Deckleistung für/ });
  await performance.click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(performance).toBeFocused();
  await expect(popup).toBeVisible();
  await view.click();
  await expect(popup.locator(".deckTableControls")).toBeVisible();
  expect(await top()).toBe(start);
  await page.keyboard.press("Escape");
  await expect(view).toBeFocused();
  await expect(popup).toHaveCount(0);
  await format.click();
  await expect(popup.getByRole("alert")).toBeVisible();
  await popup.locator("summary").click();
  expect(await top()).toBe(start);
  await popup.getByRole("button", { name: /Revised Constructed/ }).click();
  await expect(popup).toHaveCount(0);
  await expect(format).toBeFocused();
  await expect(format).toHaveAccessibleName(/Revised Constructed/);
  await expect(bar.getByRole("button", { name: "Speichern" })).toBeEnabled();
  await view.click();
  await bar.getByRole("button", { name: "Markieren", exact: true }).click();
  await expect(popup).toHaveCount(0);
  await expect(bar.locator(".deckTableSelectionButton")).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await grid.locator(".deckTableSelectPileButton").first().click();
  await expect(bar.locator(".deckTableSelectionButton")).toHaveAccessibleName(
    /2 markiert/,
  );
  await expect(grid.locator(".deckTableCard.selected")).toHaveCount(2);
  for (const width of [1800, 1280, 920, 600, 390]) {
    await page.setViewportSize({ width, height: 940 });
    const size = await bar.evaluate((el) => ({
      height: el.getBoundingClientRect().height,
      overflow: el.scrollWidth - el.clientWidth,
    }));
    expect(size).toEqual({ height: 44, overflow: 0 });
    await expect(deck).toBeVisible();
    await expect(view).toBeVisible();
    if (width === 1800 || width === 390)
      await board.screenshot({ path: info.outputPath(`toolbar-${width}.png`) });
  }
  await bar.getByRole("button", { name: "Markierungen aufheben" }).click();
  await expect(grid.locator(".deckTableCard.selected")).toHaveCount(0);
  await deck.click();
  await expect(popup).toContainText(name);
  await page.keyboard.press("Escape");
  await bar.getByRole("button", { name: "Zurück zur Liste" }).click();
  await expect(selection).toHaveValue(decks[1]!.deckId);
  await expect(page.locator(".deckFormatReview")).toBeVisible();
});

test("resizes the table and library together and only saves completed gestures", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openEditor(page);
  const divider = page.getByRole("separator", {
    name: /Breite der Kartenbibliothek/,
  });
  const library = page.locator(".deckTableLibraryPanel");
  const table = page.locator(".deckListColumn");
  const width = (element: typeof library) =>
    element.evaluate((node) => node.getBoundingClientRect().width);
  const enter = page.getByRole("button", { name: "Tischansicht", exact: true });
  await expect(divider).toHaveCount(0);
  await enter.click();
  await expect(divider).toHaveAttribute("aria-orientation", "vertical");
  const initial = await width(library);
  const tableWidth = await width(table);
  const drag = async (delta: number) => {
    const box = (await divider.boundingBox())!;
    const x = box.x + box.width / 2;
    const y = box.y + 40;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + delta, y, { steps: 5 });
  };
  await drag(-180);
  await expect.poll(() => width(library)).toBe(initial + 180);
  expect(await width(table)).toBe(tableWidth - 180);
  await page.mouse.up();
  await drag(90);
  await page.keyboard.press("Escape");
  await page.mouse.up();
  await expect.poll(() => width(library)).toBe(initial + 180);
  await divider.press("Shift+ArrowRight");
  await expect.poll(() => width(library)).toBe(initial + 140);
  await page.reload();
  await enter.click();
  await expect.poll(() => width(library)).toBe(initial + 140);
  await divider.press("ArrowLeft");
  await expect.poll(() => width(library)).toBe(initial + 150);
  await page.locator(".deckTableViewButton").click();
  await expect(page.locator(".deckTableControls")).toBeVisible();
  await expect(page.getByText("Tischbreite", { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 900, height: 900 });
  await expect(page.locator(".deckTableDivider")).toBeHidden();
  await expect.poll(() => width(library)).toBe(await width(table));
});

test("preserves columns and accessible empty panels in list and table layouts", async ({
  page,
}, info) => {
  await page.setViewportSize({ width: 1800, height: 1100 });
  const selection = await openEditor(page);
  const positions = () =>
    page
      .locator(".deckPickerPanel, .deckDetailsPanel, .deckLibraryPanel")
      .evaluateAll((nodes) =>
        nodes
          .map((node) => ({
            name: node.className.split(" ")[0],
            x: node.getBoundingClientRect().x,
            width: node.getBoundingClientRect().width,
          }))
          .sort((a, b) => a.name!.localeCompare(b.name!)),
      );
  const selected = await positions();
  await selection.selectOption("");
  expect(await positions()).toEqual(selected);
  const panel = await page.locator(".deckPanel").boundingBox();
  const library = await page.locator(".deckLibraryPanel").boundingBox();
  expect(library!.x + library!.width).toBeLessThan(panel!.x + panel!.width);
  await expect(
    page.getByRole("heading", { name: "Deckdetails", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Deckliste", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Kartenbibliothek", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Deckname ändern")).toBeDisabled();
  await expect(page.getByTestId("deck-library-view-toggle")).toBeDisabled();
  await expect(page.getByTestId("deck-library-filter-toggle")).toBeDisabled();
  await expect(
    page.getByPlaceholder("Titel, Regeltext, Typ, Subtyp"),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Neues Runner-Deck", exact: true }),
  ).toBeEnabled();
  await page.screenshot({
    path: info.outputPath("no-deck-list.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Tischansicht", exact: true }).click();
  await expect(
    page.locator(".deckBuilderGridTableMode .deckPlaceholderTable"),
  ).toBeVisible();
  await expect(selection).toBeVisible();
  await page.screenshot({
    path: info.outputPath("no-deck-table.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Listenansicht", exact: true })
    .click();
  await page.setViewportSize({ width: 640, height: 900 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    640,
  );
  await expect(selection).toBeVisible();
});
