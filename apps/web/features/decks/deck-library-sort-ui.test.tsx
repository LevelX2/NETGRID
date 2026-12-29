import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import type { CatalogDeckCard } from "../catalog/catalog-types";
import { DeckEditorPanel } from "./DeckEditorPanel";
import {
  initialDeckLibraryFilters,
  type DeckLibraryFilters,
} from "./deck-library-filters";
import type { DeckEditorMode, EditableDeck } from "./deck-table-model";
import type { DeckLibrarySortMode } from "./deck-library-sort";

type Element = DefaultTreeAdapterTypes.Element;
type Node = DefaultTreeAdapterTypes.Node;
const attr = (node: Element, name: string) =>
  node.attrs.find((a) => a.name === name)?.value;
function elements(node: Node): Element[] {
  return [
    ...("tagName" in node ? [node] : []),
    ...("childNodes" in node ? node.childNodes.flatMap(elements) : []),
  ];
}
const text = (node: Node): string =>
  "value" in node
    ? node.value
    : "childNodes" in node
      ? node.childNodes.map(text).join("")
      : "";
const hasClass = (node: Element, cls: string) =>
  (attr(node, "class") ?? "").split(/\s+/).includes(cls);
const libraryRows = (html: string) =>
  elements(parseFragment(html)).filter(
    (e) =>
      e.tagName === "article" &&
      (hasClass(e, "deckLibraryCard") || hasClass(e, "deckTableLibraryCard")),
  );
const visibleTitles = (html: string) =>
  libraryRows(html).map((row) =>
    text(elements(row).find((e) => e.tagName === "strong")!),
  );
const noop = () => undefined;
const messages = { de, en, fr };
const ice = (
  catalogCardId: number,
  title: string,
  subtype: string,
  rezCost: number | null,
  needle = false,
): CatalogDeckCard => ({
  catalogCardId,
  title,
  type: "ice",
  subtypes: [subtype],
  numeric: { rezCost, strength: 99 },
  text: needle ? "needle" : "",
  side: "corp",
  unique: false,
  faction: "neutral",
  setId: "originalset-v1",
  setName: "Original",
  collectorNumber: String(catalogCardId),
  statuses: { catalog_ready: true, playable: true, deck_legal: true },
});
const wall10 = ice(990051, "Wall Ten", "wall", 10, true),
  sentry0 = ice(990052, "Sentry Zero", "sentry", 0, true),
  gate7 = ice(990053, "Code Gate Seven", "code-gate", 7),
  wall2 = ice(990054, "A raw Wall", "wall", 2, true),
  gate2 = ice(990055, "Z raw Gate", "code-gate", 2),
  unknown = ice(990056, "Unknown ICE", "sentry", null);
const operation: CatalogDeckCard = {
  ...ice(990057, "Operation One", "wall", null, true),
  type: "operation",
  subtypes: [],
  numeric: { cost: 1 },
};
const cards = [wall10, sentry0, gate7, wall2, gate2, unknown, operation];
const presentations = Object.fromEntries(
  cards.map((card) => [
    card.catalogCardId,
    {
      title: card.title,
      type: card.type,
      setId: card.setId,
      ...(card === wall2
        ? {
            localizations: {
              de: { title: "Zulu Wand", rulesText: card.text },
              fr: { title: "Zulu Rempart", rulesText: card.text },
            },
          }
        : card === gate2
          ? {
              localizations: {
                de: { title: "Alpha Tor", rulesText: card.text },
                fr: { title: "Alpha Porte", rulesText: card.text },
              },
            }
          : {}),
    },
  ]),
);
const origins = Object.fromEntries(
  cards.map((card) => [
    card.catalogCardId,
    { quantity: 2, booster: 1, vital: 0 },
  ]),
);
const initial = initialDeckLibraryFilters();
const iceTypes = {
  ...initial.types,
  event: false,
  hardware: false,
  resource: false,
  program: false,
  icebreaker: false,
  agenda: false,
  asset: false,
  upgrade: false,
  operation: false,
};
const deck: EditableDeck = {
  deckId: "s8-fixture",
  deckVersion: "1",
  name: "Current draft",
  side: "corp",
  identityCardId: 3,
  cardPoolSnapshotId: "pool",
  formatProfileId: "unlimited",
  cards: [
    { cardId: wall10.catalogCardId, quantity: 1 },
    { cardId: sentry0.catalogCardId, quantity: 1 },
  ],
  createdAt: "2026-12-28",
  updatedAt: "2026-12-28",
  tableLayout: {
    schemaVersion: "deck-table-layout-v0.1",
    showPileNames: false,
    piles: [
      {
        id: "pile-1",
        order: 0,
        sortMode: "free",
        entries: [
          { cardId: wall10.catalogCardId, quantity: 1, order: 0 },
          { cardId: sentry0.catalogCardId, quantity: 1, order: 1 },
        ],
      },
      { id: "pile-2", order: 1, sortMode: "free", entries: [] },
    ],
  },
};
function renderEditor({
  mode = "list",
  locale = "en",
  sort,
  filters = {},
  sealed = false,
  selected = deck,
}: {
  mode?: DeckEditorMode;
  locale?: keyof typeof messages;
  sort?: DeckLibrarySortMode;
  filters?: Partial<DeckLibraryFilters>;
  sealed?: boolean;
  selected?: EditableDeck;
} = {}) {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
      <CatalogCardPresentationsProvider value={presentations}>
        <CardImagePreferenceContext.Provider
          value={{
            cardLanguage: locale,
            cardImageSourcePreference: "netgrid",
            showSetBadges: true,
          }}
        >
          <DeckEditorPanel
            mode={mode}
            onModeChange={noop}
            filters={{
              ...initial,
              types: iceTypes,
              ...(sort ? { librarySort: sort } : {}),
              ...filters,
            }}
            onFiltersChange={noop}
            localDecks={[selected]}
            selectedDeck={selected}
            selectedDeckDirty={false}
            storagePath=""
            validation={null}
            validatedSnapshot={null}
            playableCards={cards}
            cardDetailsById={Object.fromEntries(
              cards.map((card) => [card.catalogCardId, card]),
            )}
            catalogStatus="ready"
            onRetryCatalog={noop}
            importText=""
            exportText=""
            onCreateEmpty={noop}
            onSelectDeck={noop}
            onUpdateDeck={noop}
            onSave={noop}
            onUpdateQuantity={noop}
            onDuplicate={noop}
            onDelete={noop}
            onValidate={noop}
            onUseForMatch={noop}
            onExport={noop}
            onImportText={noop}
            onImport={noop}
            {...(sealed
              ? {
                  sealedContext: {
                    requiredSides: ["corp"],
                    origins,
                    registerDisabled: false,
                  },
                }
              : {})}
          />
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}
const sortSelect = (html: string) =>
  elements(parseFragment(html)).find(
    (e) => attr(e, "data-testid") === "deck-library-sort",
  )!;
const chosenSort = (html: string) =>
  elements(sortSelect(html)).find(
    (e) => e.tagName === "option" && attr(e, "selected") !== undefined,
  );

describe("S8 shared card library cost order", () => {
  it.each([
    ["list", false],
    ["list", true],
    ["table", false],
    ["table", true],
  ] as const)(
    "keeps one search in the %s library header with filters closed, sealed %s",
    (mode, sealed) => {
      const html = renderEditor({
        mode,
        sealed,
        filters: { openPanel: null, search: "needle wall" },
      });
      const nodes = elements(parseFragment(html));
      const search = nodes.filter((e) => hasClass(e, "deckBuilderSearch"));
      expect(search).toHaveLength(1);
      const library = nodes.find((e) => hasClass(e, "deckLibraryPanel"))!;
      const header = elements(library).find((e) =>
        hasClass(e, "deckBuilderPanelHeader"),
      );
      expect(search[0]!.parentNode).toBe(header);
      expect(visibleTitles(html).sort()).toEqual(
        [wall2.title, wall10.title].sort(),
      );
    },
  );
  it.each([
    ["list", false],
    ["table", false],
    ["list", true],
    ["table", true],
  ] as const)(
    "shows cost asc/desc across ICE subtypes in %s, sealed %s",
    (mode, sealed) => {
      const asc = renderEditor({ mode, sealed, sort: "cost-asc" });
      const desc = renderEditor({ mode, sealed, sort: "cost-desc" });
      expect(visibleTitles(asc)).toEqual([
        sentry0.title,
        wall2.title,
        gate2.title,
        gate7.title,
        wall10.title,
        unknown.title,
      ]);
      expect(visibleTitles(desc)).toEqual([
        wall10.title,
        gate7.title,
        wall2.title,
        gate2.title,
        sentry0.title,
        unknown.title,
      ]);
      expect(attr(chosenSort(asc)!, "value")).toBe("cost-asc");
      expect(attr(chosenSort(desc)!, "value")).toBe("cost-desc");
      if (mode === "list") {
        expect(text(libraryRows(asc)[0]!)).toContain("Rez 0");
        expect(text(libraryRows(asc)[4]!)).toContain("Rez 10");
      }
    },
  );
  it.each(["de", "fr"] as const)(
    "uses the actual displayed localized names on a cost tie in %s",
    (locale) => {
      const asc = visibleTitles(renderEditor({ locale, sort: "cost-asc" }));
      const desc = visibleTitles(renderEditor({ locale, sort: "cost-desc" }));
      const pair =
        locale === "de"
          ? ["Alpha Tor", "Zulu Wand"]
          : ["Alpha Porte", "Zulu Rempart"];
      expect(asc.slice(1, 3)).toEqual(pair);
      expect(desc.slice(2, 4)).toEqual(pair);
    },
  );
  it.each(["de", "en", "fr"] as const)(
    "shows default and both localized choices in %s",
    (locale) => {
      const html = renderEditor({ locale });
      const select = sortSelect(html);
      expect(select).toBeDefined();
      const options = elements(select).filter((e) => e.tagName === "option");
      expect(options.map((e) => attr(e, "value"))).toEqual([
        "group-title",
        "cost-asc",
        "cost-desc",
      ]);
      expect(options.map(text)).toEqual(
        Object.values(messages[locale].Decks.editor.librarySort),
      );
      expect(attr(chosenSort(html)!, "value")).toBe("group-title");
      expect(html).toContain(messages[locale].Decks.editor.librarySortLabel);
      expect(renderEditor({ locale, sort: "cost-asc" })).toContain(
        messages[locale].Decks.editor.libraryCostSortHelp,
      );
    },
  );
  it("keeps type/search filters and selected deck filtering in either cost direction", () => {
    expect(
      visibleTitles(
        renderEditor({ sort: "cost-asc", filters: { search: "needle" } }),
      ),
    ).toEqual([sentry0.title, wall2.title, wall10.title]);
    expect(
      visibleTitles(
        renderEditor({ sort: "cost-desc", filters: { search: "needle" } }),
      ),
    ).toEqual([wall10.title, wall2.title, sentry0.title]);
    expect(
      visibleTitles(
        renderEditor({ sort: "cost-asc", filters: { onlyInDeck: true } }),
      ),
    ).toEqual([sentry0.title, wall10.title]);
  });
  it("never sorts or changes existing deck piles or their selected sort mode", () => {
    const pileCardTitles = (html: string) =>
      elements(parseFragment(html))
        .filter((e) => hasClass(e, "deckTableCardCaption"))
        .map(text);
    const asc = renderEditor({ mode: "table", sort: "cost-asc" });
    const desc = renderEditor({ mode: "table", sort: "cost-desc" });
    expect(pileCardTitles(asc)).toEqual([wall10.title, sentry0.title]);
    expect(pileCardTitles(desc)).toEqual(pileCardTitles(asc));
    for (const html of [asc, desc]) {
      const summary = elements(parseFragment(html)).find((e) => hasClass(e, "deckTableSummary"));
      expect(text(summary!)).toBe("2 cards · 2 piles");
    }
  });
});
