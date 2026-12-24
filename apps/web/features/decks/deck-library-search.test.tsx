import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";

import de from "../../messages/de.json";
import type { CatalogDeckCard } from "../catalog/catalog-types";
import { DeckEditorPanel } from "./DeckEditorPanel";
import { DeckFormatBadges } from "./DeckFormatBadges";
import {
  initialDeckLibraryFilters,
  type DeckLibraryFilters,
} from "./deck-library-filters";
import type { EditableDeck } from "./deck-table-model";

const ignore = () => undefined;
const card = (
  catalogCardId: number,
  type: string,
  subtypes: string[],
): CatalogDeckCard => ({
  catalogCardId,
  title: `Example ${catalogCardId}`,
  text: "No search term here.",
  side: "corp",
  type,
  subtypes,
  unique: false,
  faction: "neutral",
  setId: "originalset-v1",
  setName: "Original",
  collectorNumber: String(catalogCardId),
  numeric: {},
  statuses: { catalog_ready: true, playable: true, deck_legal: true },
});
const cards = [
  card(999001, "agenda", ["research"]),
  card(999002, "agenda", ["black-ops", "research"]),
  card(999003, "agenda", ["black_ops"]),
  card(999004, "operation", ["research"]),
];
const deck: EditableDeck = {
  deckId: "search-test",
  deckVersion: "1.0.0",
  name: "Testdeck",
  side: "corp",
  identityCardId: 3,
  cardPoolSnapshotId: "pool",
  formatProfileId: "unlimited",
  cards: [],
  createdAt: "2026-12-24",
  updatedAt: "2026-12-24",
};

function renderEditor(filters: Partial<DeckLibraryFilters>) {
  return renderToStaticMarkup(
    <IntlProvider locale="de" messages={de} timeZone="UTC">
      <DeckEditorPanel
        mode="list"
        onModeChange={ignore}
        filters={{ ...initialDeckLibraryFilters(), ...filters }}
        onFiltersChange={ignore}
        localDecks={[deck]}
        selectedDeck={deck}
        selectedDeckDirty={false}
        storagePath=""
        validation={null}
        validatedSnapshot={null}
        playableCards={cards}
        cardDetailsById={{}}
        catalogStatus="ready"
        onRetryCatalog={ignore}
        importText=""
        exportText=""
        onCreateEmpty={ignore}
        onSelectDeck={ignore}
        onUpdateDeck={ignore}
        onSave={ignore}
        onUpdateQuantity={ignore}
        onDuplicate={ignore}
        onDelete={ignore}
        onValidate={ignore}
        onUseForMatch={ignore}
        onExport={ignore}
        onImportText={ignore}
        onImport={ignore}
      />
    </IntlProvider>,
  );
}
/** Library order follows the type line, so compare the identities only. */
const foundCards = (markup: string) =>
  cards
    .map(({ catalogCardId }) => catalogCardId)
    .filter((id) => markup.includes(`Example ${id} hinzufügen`));

describe("deck library search", () => {
  it.each([
    ["Research", [999001, 999002, 999004]],
    ["Forschung", [999001, 999002, 999004]],
    ["Research-Agenda", [999001, 999002]],
    ["Forschung Agenda", [999001, 999002]],
    ["Black Ops", [999002, 999003]],
    ["black-ops", [999002, 999003]],
    ["Schwarze Operation", [999002, 999003]],
    ["Sabotage", []],
  ])("finds cards for %s by type and subtype", (search, expected) => {
    const markup = renderEditor({ search });
    expect(foundCards(markup)).toEqual(expected);
    expect(markup).not.toContain("deckHiddenMatches");
  });

  it("names matches that an active filter hides", () => {
    const { types } = initialDeckLibraryFilters();
    const markup = renderEditor({
      search: "Research",
      types: { ...types, agenda: false },
    });
    expect(foundCards(markup)).toEqual([999004]);
    expect(markup).toContain("2 weitere Treffer durch Filter ausgeblendet");
    expect(markup).toContain("Filter zurücksetzen");
  });
});

it("uses the project tooltip for the detailed format choices", () => {
  const render = (detailed: boolean) =>
    renderToStaticMarkup(
      <IntlProvider locale="de" messages={de} timeZone="UTC">
        <DeckFormatBadges detailed={detailed} onPreferred={ignore} />
      </IntlProvider>,
    );
  expect(render(true)).toContain("data-deck-help");
  expect(render(true)).not.toContain("title=");
  expect(render(false)).toContain("title=");
});
