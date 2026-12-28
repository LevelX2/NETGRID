import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { readFileSync } from "node:fs";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { DeckTableBoard } from "./DeckTableBoard";
import { DeckEditorPanel } from "./DeckEditorPanel";
import { DeckTableLibraryCard } from "./DeckBuilderCards";
import { initialDeckLibraryFilters } from "./deck-library-filters";
import type { EditableDeck, DeckEditorMode } from "./deck-table-model";
import type { CatalogDeckCard } from "../catalog/catalog-types";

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
const badge = (row: Element) =>
  elements(row).find((e) => hasClass(e, "sealedPoolRemaining"));
const button = (row: Element, label: string) =>
  elements(row).find(
    (e) => e.tagName === "button" && attr(e, "aria-label") === label,
  );
const noop = () => undefined;
const card = (
  catalogCardId: number,
  title: string,
  type: string,
  subtypes: string[],
  rezCost: number,
): CatalogDeckCard => ({
  catalogCardId,
  title,
  type,
  subtypes,
  numeric: { rezCost },
  text: "",
  side: "corp",
  unique: false,
  faction: "neutral",
  setId: "originalset-v1",
  setName: "Original",
  collectorNumber: String(catalogCardId),
  statuses: { catalog_ready: true, playable: true, deck_legal: true },
});
const wall = card(990041, "Test Wall", "ice", ["wall"], 2),
  gate = card(990042, "Test Code Gate", "ice", ["code-gate"], 7),
  op = card(990043, "Test Operation", "operation", [], 0),
  foreign = card(990044, "Foreign ICE", "ice", ["wall"], 3);
const own = [wall, gate, op];
const origins = Object.fromEntries(
  own.map((c) => [
    c.catalogCardId,
    { quantity: c === wall ? 2 : 1, booster: 1, vital: 0 },
  ]),
);
const defaultFilters = initialDeckLibraryFilters();
const iceTypes = {
  ...defaultFilters.types,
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
function fixture(quantity: number): EditableDeck {
  return {
    deckId: "selected-draft",
    deckVersion: "1",
    name: "Current draft",
    side: "corp",
    identityCardId: 3,
    cardPoolSnapshotId: "pool",
    formatProfileId: "unlimited",
    cards: quantity ? [{ cardId: wall.catalogCardId, quantity }] : [],
    createdAt: "2026-12-28",
    updatedAt: "2026-12-28",
    tableLayout: {
      schemaVersion: "deck-table-layout-v0.1",
      showPileNames: false,
      piles: [0, 1].map((n) => ({
        id: `pile-${n}`,
        order: n,
        sortMode: "free",
        entries:
          n < quantity
            ? [{ cardId: wall.catalogCardId, quantity: 1, order: 0 }]
            : [],
      })),
    },
  };
}
const locales = { de, en, fr };
function render(node: React.ReactNode, locale: keyof typeof locales = "en") {
  return renderToStaticMarkup(
    <IntlProvider locale={locale} messages={locales[locale]} timeZone="UTC">
      {node}
    </IntlProvider>,
  );
}
function editor(
  mode: DeckEditorMode,
  quantity: number,
  onlyAvailable?: boolean,
  locale: keyof typeof locales = "en",
  sealed = true,
  sealedOverlap?: number,
) {
  const deck = fixture(quantity);
  const alt = {
    ...fixture(2),
    deckId: "alternate",
    name: "Independent alternate",
  };
  return render(
    <DeckEditorPanel
      mode={mode}
      onModeChange={noop}
      filters={{
        ...defaultFilters,
        types: iceTypes,
        ...(onlyAvailable === undefined ? {} : { onlyAvailable }),
        ...(sealedOverlap === undefined
          ? {}
          : { sealedLibraryOverlapPercent: sealedOverlap }),
      }}
      onFiltersChange={noop}
      localDecks={[deck, alt]}
      selectedDeck={deck}
      selectedDeckDirty={false}
      storagePath=""
      validation={null}
      validatedSnapshot={null}
      playableCards={sealed ? [...own, foreign] : own}
      cardDetailsById={Object.fromEntries(own.map((c) => [c.catalogCardId, c]))}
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
    />,
    locale,
  );
}
const rowFor = (html: string, title: string) =>
  libraryRows(html).find((row) =>
    elements(row).some((e) => e.tagName === "strong" && text(e) === title),
  );

describe("S7 own Sealed library remaining count", () => {
  it.each(["list", "table"] as const)(
    "filters the final copy and immediately restores it in %s without another draft's quantity",
    (mode) => {
      const one = editor(mode, 1);
      const two = editor(mode, 2);
      const again = editor(mode, 1);
      expect(libraryRows(one)).toHaveLength(2);
      expect(libraryRows(two)).toHaveLength(1);
      expect(libraryRows(again)).toHaveLength(2);
      expect(text(badge(rowFor(one, wall.title)!)!)).toContain("1 of 2");
      expect(rowFor(two, wall.title)).toBeUndefined();
      expect(rowFor(two, gate.title)).toBeDefined();
      expect(rowFor(two, foreign.title)).toBeUndefined();
      expect(rowFor(two, op.title)).toBeUndefined();
      expect(two).toContain("1 of 3 visible valid Corp cards");
      const toggle = elements(parseFragment(two)).find(
        (e) => attr(e, "data-testid") === "sealed-only-available",
      );
      expect(toggle && attr(toggle, "checked")).toBe("");
      const empty = editor(mode, 0);
      expect(text(badge(rowFor(empty, wall.title)!)!)).toContain("2 of 2");
    },
  );
  it.each(["de", "en", "fr"] as const)(
    "shows zero, hatch and the translated label with exhausted cards enabled in %s",
    (locale) => {
      const html = editor("table", 2, false, locale);
      const row = rowFor(html, wall.title)!;
      expect(row).toBeDefined();
      expect(hasClass(row, "sealedPoolExhausted")).toBe(true);
      const amount = { de: "0 von 2", en: "0 of 2", fr: "0 sur 2" }[locale];
      const available = {
        de: "Noch 0 von 2 verfügbar",
        en: "0 of 2 still available",
        fr: "Encore 0 sur 2 disponibles",
      }[locale];
      const count = badge(row)!;
      const visible = elements(count).find((node) => attr(node, "aria-hidden") === "true");
      expect(text(visible!)).toBe("0/2");
      expect(text(count)).toContain(amount);
      expect(text(count)).toContain(available);
      expect(attr(row, "tabindex")).toBe("0");
      expect(elements(row).some((e) => attr(e, "draggable") === "false")).toBe(
        true,
      );
      const doc = elements(parseFragment(html));
      const toggle = doc.find(
        (e) => attr(e, "data-testid") === "sealed-only-available",
      );
      expect(toggle).toBeDefined();
      expect(toggle && attr(toggle, "checked")).toBeUndefined();
      expect(html).toContain(locales[locale].Sealed.onlyAvailableCards);
      expect(html).toContain(locales[locale].Sealed.availableQuantityLegend);
    },
  );
  it("keeps list decrement/detail and the actual deck's used quantity available at zero", () => {
    const html = editor("list", 2, false);
    const row = rowFor(html, wall.title)!;
    expect(hasClass(row, "sealedPoolExhausted")).toBe(true);
    expect(attr(row, "tabindex")).toBe("0");
    expect(attr(button(row, "Add Test Wall")!, "disabled")).toBe("");
    expect(attr(button(row, "Remove Test Wall")!, "disabled")).toBeUndefined();
    const deckRows = elements(parseFragment(html)).filter(
      (e) => e.tagName === "article" && hasClass(e, "deckListCard"),
    );
    expect(
      deckRows.some((row) => text(row).includes("2 of 2") && !badge(row)),
    ).toBe(true);
    expect(
      deckRows.some(
        (row) =>
          button(row, "Remove Test Wall") &&
          attr(button(row, "Remove Test Wall")!, "disabled") === undefined,
      ),
    ).toBe(true);
  });
  it("locks only the additional table copy across piles, not moving/removing an existing instance", () => {
    const renderBoard = (quantity: number) =>
      render(
        <DeckTableBoard
          copyFillTarget={null}
          layout={fixture(quantity).tableLayout!}
          deckSets={null}
          deckName="Current draft"
          deckSide="corp"
          cardLookup={new Map([[wall.catalogCardId, wall]])}
          cardDetailsById={{ [wall.catalogCardId]: wall }}
          activeMenuKey={`pile-0:${wall.catalogCardId}:0`}
          cardWidth={94}
          controlsOpen={false}
          numericDetailsReady
          overlapPercent={64}
          tableWidth={250}
          dirty={false}
          sealed
          poolOrigins={origins}
          selectedCardIndexes={new Map()}
          selectedCardKeys={new Set()}
          selectedCards={[]}
          selectionMode={false}
          agendaStatus={null}
          onBack={noop}
          onCardClick={noop}
          onClearSelection={noop}
          onDuplicateCard={noop}
          onMenu={noop}
          onDropCard={noop}
          onRenamePile={noop}
          onRemoveCard={noop}
          onArrangeDeck={noop}
          onInsertPileAt={noop}
          onSave={noop}
          onSelectPile={noop}
          onSetTableWidth={noop}
          onSetCardWidth={noop}
          onSetOverlapPercent={noop}
          onSetPileCount={noop}
          onToggleControls={noop}
          onShowPileNames={noop}
          onSetPileSortMode={noop}
          onToggleSelectionMode={noop}
        />,
      );
    for (const quantity of [1, 2]) {
      const doc = elements(parseFragment(renderBoard(quantity)));
      const menu = doc.find((e) => hasClass(e, "deckTableCardMenu"))!;
      expect(menu).toBeDefined();
      const menuButtons = elements(menu).filter((e) => e.tagName === "button");
      const copy = menuButtons.find((e) => text(e) === "Copy")!;
      const remove = menuButtons.find((e) => text(e) === "Remove")!;
      expect(attr(copy, "disabled")).toBe(quantity === 2 ? "" : undefined);
      expect(attr(remove, "disabled")).toBeUndefined();
      expect(
        doc.filter(
          (e) =>
            hasClass(e, "deckTableCardInner") &&
            attr(e, "draggable") === "true",
        ),
      ).toHaveLength(quantity);
    }
  });
  it("leaves the personal library without Sealed controls or counts", () => {
    const html = editor("list", 2, undefined, "en", false);
    expect(rowFor(html, wall.title)).toBeDefined();
    expect(rowFor(html, gate.title)).toBeDefined();
    expect(html).not.toContain('data-testid="sealed-only-available"');
    expect(html).not.toContain("sealedPoolRemaining");
  });
  it("limits only the Sealed library's visible overlap, never deck piles or personal cards", () => {
    const sealed = editor("table", 1, true, "en", true, 72);
    const personal = editor("table", 1, undefined, "en", false, 72);
    const styleFor = (html: string) =>
      attr(
        elements(parseFragment(html)).find((e) =>
          hasClass(e, "deckBuilderGridTableMode"),
        )!,
        "style",
      )!;
    expect(styleFor(sealed)).toContain(
      `--deck-table-library-overlap-offset:${6 - Math.round(92 * 1.4 * 0.34)}px`,
    );
    expect(styleFor(personal)).toContain(
      "--deck-table-library-overlap-offset:6px",
    );
    expect(
      styleFor(sealed).match(/--deck-table-overlap-offset:[^;]+/)?.[0],
    ).toBe(styleFor(personal).match(/--deck-table-overlap-offset:[^;]+/)?.[0]);
  });
  it("renders real Wall and Code Gate graphic wrappers with a separate non-interactive central overlay", () => {
    const html = render(
      <>
        <DeckTableLibraryCard
          card={wall}
          detail={wall}
          quantity={2}
          poolOrigin={origins[wall.catalogCardId]}
          overlapped
          selected={false}
          stackIndex={2}
          onSelect={vi.fn()}
        />
        <DeckTableLibraryCard
          card={gate}
          detail={gate}
          quantity={0}
          poolOrigin={origins[gate.catalogCardId]}
          overlapped
          selected={false}
          stackIndex={3}
          onSelect={vi.fn()}
        />
      </>,
    );
    const rows = libraryRows(html);
    expect(rows).toHaveLength(2);
    for (const row of rows) {
      expect(hasClass(row, "overlapped")).toBe(true);
      expect(elements(row).some((e) => hasClass(e, "deckCardThumb"))).toBe(
        true,
      );
      expect(badge(row)).toBeDefined();
    }
    expect(
      elements(rows[0]!).some((e) => attr(e, "draggable") === "false"),
    ).toBe(true);
    expect(
      elements(rows[1]!).some((e) => attr(e, "draggable") === "true"),
    ).toBe(true);
    // This is a stylesheet/DOM contract, not a physical browser measurement.
    const css = readFileSync(
      new URL("../../app/styles/deck-editor.css", import.meta.url),
      "utf8",
    );
    const placement = css.match(
      /\.deckTableLibraryCard \.sealedPoolRemaining\s*\{([^}]+)\}/,
    )?.[1];
    expect(placement).toContain("top: 50%");
    expect(placement).toContain("inset-inline-start: 50%");
    expect(placement).toContain("pointer-events: none");
    expect(placement).toContain("rgb(12 19 29 / 0.62)");
    expect(css).toMatch(
      /\.deckTableLibraryCard\.sealedPoolExhausted \.sealedPoolRemaining\s*\{[^}]*background: rgb\(41 20 25 \/ 0\.76\)/,
    );
    expect(css).toMatch(
      /\.deckTableLibraryCard\.sealedPoolExhausted \.deckCardThumb::after\s*\{[^}]*repeating-linear-gradient\(/s,
    );
  });
});
