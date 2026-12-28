import { parseFragment, type DefaultTreeAdapterMap } from "parse5";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { DeckTableBoard } from "./DeckTableBoard";
import {
  applyDeckTablePileSort,
  deckCardsFromTableLayout,
  DECK_TABLE_CARD_WIDTH_MIN,
  insertDeckTableEntry,
  reorderDeckTableEntries,
  type DeckTableLayout,
  type DeckTableLayoutEntry,
} from "./deck-table-model";

const messages = { de, en, fr };
const longName = "Langer umbenannter Stapel / long renamed pile";
const noop = () => {};
const cardLookup = new Map([
  [
    9189,
    {
      catalogCardId: 9189,
      side: "corp" as const,
      type: "ice",
      subtypes: [],
      title: "Zeta",
    },
  ],
  [
    9190,
    {
      catalogCardId: 9190,
      side: "corp" as const,
      type: "ice",
      subtypes: [],
      title: "Alpha",
    },
  ],
]);
function entries(ids: number[]): DeckTableLayoutEntry[] {
  return ids.map((cardId, order) => ({ cardId, quantity: 1, order }));
}
function original(): DeckTableLayout {
  return {
    schemaVersion: "deck-table-layout-v0.1",
    showPileNames: true,
    piles: [
      {
        id: "source",
        order: 0,
        name: longName,
        sortMode: "free",
        entries: entries([9189, 9189, 9189, ...Array<number>(10).fill(9190)]),
      },
      {
        id: "target",
        order: 1,
        sortMode: "free",
        entries: entries(Array<number>(6).fill(9190)),
      },
      { id: "empty", order: 2, name: "Leer", sortMode: "free", entries: [] },
    ],
  };
}

function render(
  layout: DeckTableLayout,
  locale: keyof typeof messages,
  sealed: boolean,
  selectionMode = false,
  readOnly = false,
  standardPreview = false,
) {
  return parseFragment(
    renderToStaticMarkup(
      <IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC">
        <DeckTableBoard
          copyFillTarget={null}
          layout={layout}
          deckMenu={null}
          deckName="Synthetic deck"
          deckSide="corp"
          cardLookup={cardLookup}
          cardDetailsById={{}}
          activeMenuKey={null}
          cardWidth={DECK_TABLE_CARD_WIDTH_MIN}
          numericDetailsReady={false}
          overlapPercent={65}
          dirty={standardPreview}
          standardPreview={standardPreview}
          sealed={sealed}
          readOnly={readOnly}
          selectedCardIndexes={new Map()}
          selectedCardKeys={new Set()}
          selectedCards={[]}
          selectionMode={selectionMode}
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
          onSetCardWidth={noop}
          onSetOverlapPercent={noop}
          onSetPileCount={noop}
          onShowPileNames={noop}
          onSetPileSortMode={noop}
          onToggleSelectionMode={noop}
        />
      </IntlProvider>,
    ),
  );
}
type Node = DefaultTreeAdapterMap["node"];
type Element = DefaultTreeAdapterMap["element"];
function elements(
  node: Node,
  predicate: (element: Element) => boolean,
): Element[] {
  const matches = "attrs" in node && predicate(node) ? [node] : [];
  return "childNodes" in node
    ? [
        ...matches,
        ...node.childNodes.flatMap((child) => elements(child, predicate)),
      ]
    : matches;
}
function attr(node: Element, key: string) {
  return node.attrs.find((attribute) => attribute.name === key)?.value;
}
function classNodes(node: Node, name: string) {
  return elements(
    node,
    (element) => attr(element, "class")?.split(/\s+/).includes(name) ?? false,
  );
}
function text(node: Node): string {
  return "value" in node
    ? node.value
    : "childNodes" in node
      ? node.childNodes.map(text).join("")
      : "";
}
function counts(node: Node) {
  return classNodes(node, "deckTablePile").map((pile) => {
    const badges = classNodes(pile, "deckTablePileCount");
    expect(badges).toHaveLength(1);
    expect(attr(badges[0]!, "aria-hidden")).toBe("true");
    expect(attr(badges[0]!, "title")).toBe(attr(pile, "aria-label"));
    return Number(text(badges[0]!));
  });
}
function deckTotal(layout: DeckTableLayout) {
  return deckCardsFromTableLayout(layout).reduce(
    (sum, entry) => sum + entry.quantity,
    0,
  );
}

it("keeps arrangement available without a save action or saved indicator in the standard preview", () => {
  const preview = render(original(), "de", false, false, false, true);
  expect(classNodes(preview, "deckTableSaveButton")).toHaveLength(0);
  expect(classNodes(preview, "deckTableSaveState")).toHaveLength(0);
  expect(classNodes(preview, "deckTableViewButton")).toHaveLength(1);
  expect(attr(classNodes(preview, "deckTableBack")[0]!, "aria-label")).toBe(
    de.Decks.table.backToMatchStart,
  );
});

describe.each([false, true])(
  "shared deck table pile count (Sealed=%s)",
  (sealed) => {
    it.each([
      [
        "de",
        `${longName} mit 13 Karten`,
        "Stapel 2 mit 6 Karten",
        "Leer mit 0 Karten",
        "Stapel 2",
      ],
      [
        "en",
        `${longName} with 13 cards`,
        "Pile 2 with 6 cards",
        "Leer with 0 cards",
        "Pile 2",
      ],
      [
        "fr",
        `${longName} · 13 cartes`,
        "Pile 2 · 6 cartes",
        "Leer · 0 cartes",
        "Pile 2",
      ],
    ] as const)(
      "shows named, numbered and empty piles, with existing controls in %s",
      (locale, named, numbered, empty, pileNumber) => {
        const layout = original();
        const node = render(layout, locale, sealed, true);
        const piles = classNodes(node, "deckTablePile");
        expect(counts(node)).toEqual([13, 6, 0]);
        expect(piles.map((pile) => attr(pile, "aria-label"))).toEqual([
          named,
          numbered,
          empty,
        ]);
        expect(
          elements(piles[0]!, (element) => element.tagName === "input").map(
            (input) => attr(input, "value"),
          ),
        ).toEqual([longName]);
        for (const pile of piles) {
          const controls = classNodes(pile, "deckTablePileControls");
          expect(controls).toHaveLength(1);
          expect(classNodes(controls[0]!, "deckTablePileCount")).toHaveLength(
            1,
          );
          for (const name of [
            "deckTablePileMoveHandle",
            "deckTablePileInsertButton",
            "deckTableSelectPileButton",
          ]) {
            const buttons = classNodes(controls[0]!, name);
            expect(buttons).toHaveLength(1);
            expect(buttons[0]!.tagName).toBe("button");
            expect(attr(buttons[0]!, "disabled")).toBeUndefined();
          }
          expect(
            elements(pile, (element) => element.tagName === "select"),
          ).toHaveLength(1);
        }
        const numberedNode = render(
          { ...layout, showPileNames: false },
          locale,
          sealed,
        );
        expect(counts(numberedNode)).toEqual([13, 6, 0]);
        expect(
          elements(
            classNodes(numberedNode, "deckTablePile")[1]!,
            (element) => element.tagName === "strong",
          ).map(text),
        ).toContain(pileNumber);
      },
    );

    it("keeps three physical copies of one title, and follows model move/add/remove/sort without changing the deck total on moves", () => {
      const layout = original();
      const source = layout.piles[0]!;
      const target = layout.piles[1]!;
      const third = layout.piles[2]!;
      const triple = {
        ...layout,
        piles: [
          { ...source, entries: source.entries.slice(0, 3) },
          target,
          third,
        ],
      };
      expect(counts(render(triple, "en", sealed))).toEqual([3, 6, 0]);
      // Same native table model helpers as the editor's cross-pile drop and sort path.
      const [moving, ...remaining] = source.entries;
      const moved = {
        ...layout,
        piles: [
          { ...source, entries: reorderDeckTableEntries(remaining) },
          { ...target, entries: insertDeckTableEntry(target.entries, moving!) },
          third,
        ],
      };
      expect(counts(render(moved, "en", sealed))).toEqual([12, 7, 0]);
      expect(deckTotal(layout)).toBe(19);
      expect(deckTotal(moved)).toBe(19);
      expect(deckCardsFromTableLayout(moved)).toEqual(
        deckCardsFromTableLayout(layout),
      );
      const added = {
        ...moved,
        piles: [
          moved.piles[0]!,
          moved.piles[1]!,
          {
            ...third,
            entries: insertDeckTableEntry(third.entries, {
              cardId: 9189,
              order: 0,
              quantity: 1,
            }),
          },
        ],
      };
      expect(counts(render(added, "en", sealed))).toEqual([12, 7, 1]);
      expect(deckTotal(added)).toBe(20);
      const removed = {
        ...added,
        piles: [
          added.piles[0]!,
          {
            ...added.piles[1]!,
            entries: reorderDeckTableEntries(added.piles[1]!.entries.slice(1)),
          },
          added.piles[2]!,
        ],
      };
      expect(counts(render(removed, "en", sealed))).toEqual([12, 6, 1]);
      expect(deckTotal(removed)).toBe(19);
      const sorted = {
        ...removed,
        piles: removed.piles.map((pile) =>
          applyDeckTablePileSort({ ...pile, sortMode: "name" }, cardLookup, {}),
        ),
      };
      expect(sorted.piles[0]!.entries[0]!.cardId).toBe(9190);
      expect(counts(render(sorted, "en", sealed))).toEqual([12, 6, 1]);
      expect(deckCardsFromTableLayout(sorted)).toEqual(
        deckCardsFromTableLayout(removed),
      );
      expect(counts(render(sorted, "en", sealed, false, true))).toEqual([
        12, 6, 1,
      ]);
    });
  },
);
