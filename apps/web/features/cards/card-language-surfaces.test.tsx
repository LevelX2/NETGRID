import { testCardTitle } from "../../../../tests/fixtures/card-title";
import { markupText, markupAttributes, markupElementTexts } from "../../test-utils/markup";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";

import en from "../../messages/en.json";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CatalogPanel } from "../catalog/CatalogPanel";
import { allCatalogProductSets } from "../catalog/catalog-model";
import type { CatalogCardDetail } from "../catalog/catalog-types";
import {
  DeckBuilderPreview,
  DeckLibraryCard,
  DeckListCard,
  DeckTableLibraryCard,
} from "../decks/DeckBuilderCards";
import { DeckEditorPanel } from "../decks/DeckEditorPanel";
import { initialDeckLibraryFilters } from "../decks/deck-library-filters";
import type { EditableDeck } from "../decks/deck-table-model";
import type { CardLanguage } from "../settings/settings-model";
import {
  CardImagePreferenceContext,
  CardTooltipSettingsContext,
} from "./card-display-settings";

const ignore = () => undefined;
const card: CatalogCardDetail = {
  catalogCardId: 650,
  title: "Hot-Plug Bay",
  text: "Your maximum hand size is increased by 1.",
  localizations: {
    fr: {
      title: "Baie de branchement à chaud",
      rulesText: "+1 à la taille maximale de votre main.",
    },
    de: {
      title: "Wechselschacht",
      rulesText: "Deine maximale Handgröße ist um 1 erhöht.",
    },
  },
  side: "runner",
  type: "hardware",
  subtypes: [],
  faction: "neutral",
  setId: "maintenance-window",
  setName: "Maintenance Window",
  collectorNumber: "R-17",
  numeric: { installCost: 2 },
  engineCardId: 650,
  statuses: {
    imported: true,
    validated: true,
    catalog_ready: true,
    implemented: true,
    engine_supported: true,
    playable: true,
    human_playable: true,
    ai_supported: true,
    deck_legal: true,
    format_legal: true,
    blocked: false,
  },
  blockReasons: [],
};

const deck: EditableDeck = {
  deckId: "language-test",
  deckVersion: "1.0.0",
  name: "My deck",
  side: "runner",
  identityCardId: 587,
  cardPoolSnapshotId: "pool",
  formatProfileId: "netgrid_private_local_v1",
  cards: [{ cardId: 650, quantity: 3 }],
  createdAt: "2026-12-01",
  updatedAt: "2026-12-01",
};

function render(children: ReactNode, cardLanguage: CardLanguage) {
  return renderToStaticMarkup(
    <IntlProvider locale="en" messages={en} timeZone="UTC">
      <CatalogCardPresentationsProvider value={{ 650: card }}>
        <CardImagePreferenceContext.Provider
          value={{
            cardImageSourcePreference: "netgrid",
            cardLanguage,
            showSetBadges: true,
          }}
        >
          <CardTooltipSettingsContext.Provider
            value={{ language: "en", mode: "enhanced", hoverOpenDelayMs: 1000 }}
          >
            {children}
          </CardTooltipSettingsContext.Provider>
        </CardImagePreferenceContext.Provider>
      </CatalogCardPresentationsProvider>
    </IntlProvider>,
  );
}

describe.each(["de", "en", "fr"] as const)(
  "%s card language across card lists",
  (language) => {
    const title = testCardTitle(650, language);
    const rules = {
      de: "Deine maximale Handgröße",
      en: "Your maximum hand size",
      fr: "taille maximale de votre main",
    }[language];

    it("localizes deck library cards, previews, deck rows and their quantity controls independently of UI and tooltips", () => {
      const shared = { card, detail: card, quantity: 3, onSelect: ignore };
      const surfaces = [
          <DeckLibraryCard
            {...shared}
            selected={false}
            onAdd={ignore}
            onRemove={ignore}
          />,
          <DeckBuilderPreview {...shared} onAdd={ignore} onRemove={ignore} />,
          <DeckListCard
            {...shared}
            cardId={650}
            selected={false}
            onIncrement={ignore}
            onDecrement={ignore}
            onRemove={ignore}
          />,
          <DeckTableLibraryCard
            {...shared}
            overlapped={false}
            selected={false}
            stackIndex={1}
          />,
      ];
      const rendered = surfaces.map(surface => render(surface, language));
      for (const html of rendered) expect(markupText(html)).toContain(title);
      const markup = rendered.join("");
      expect(markup).toContain(rules);
      expect(markupAttributes(markup, "button", "aria-label")).toContain(`Add ${title}`);
      if (language === "de") {
        expect(markup).not.toContain("Hot-Plug Bay");
        expect(markup).not.toContain("Your maximum hand size");
      }
    });

    it("uses the same title and rules for the catalog list and detail", () => {
      const markup = render(
        <CatalogPanel
          cards={[card]}
          deckUsageDecks={[]}
          deckUsageStatus="ready"
          detail={card}
          detailError={false}
          filters={null}
          resultStatus="ready"
          search=""
          side="all"
          setAddons={allCatalogProductSets()}
          setCounts={{}}
          selectedId={650}
          filtersOpen={false}
          rarityCounts={{ all: 1, common: 0, uncommon: 0, rare: 0, vital: 0 }}
          rarityFilter="all"
          typeCounts={{ hardware: 1 }}
          typeFilters={{
            ice: true,
            agenda: true,
            icebreaker: true,
            asset: true,
            upgrade: true,
            operation: true,
            event: true,
            hardware: true,
            resource: true,
            program: true,
          }}
          onSearch={ignore}
          onSide={ignore}
          onSetSelectionChange={ignore}
          onSelect={ignore}
          onFiltersOpen={ignore}
          onRarity={ignore}
          onTypeFilter={ignore}
          onSelectAllTypes={ignore}
          onClearTypeFilters={ignore}
          onRetry={ignore}
        />,
        language,
      );
      expect(markupElementTexts(markup, "strong")).toContain(title);
      const heading = title === card.title ? title : `${title} (${card.title})`;
      expect(markupElementTexts(markup, "h3")).toContain(heading);
      expect(markup).toContain(rules);
    });

    it.each(["list", "table"] as const)(
      "renders the %s editor without changing ID-based deck data",
      (mode) => {
        const originalDeck = structuredClone(deck);
        const markup = render(
          <DeckEditorPanel
            mode={mode}
            onModeChange={ignore}
            filters={initialDeckLibraryFilters()}
            onFiltersChange={ignore}
            localDecks={[deck]}
            selectedDeck={deck}
            selectedDeckDirty={false}
            storagePath=""
            validation={null}
            validatedSnapshot={null}
            playableCards={[card]}
            cardDetailsById={{ 650: card }}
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
          />,
          language,
        );
        expect(markup).toContain(title);
        if (mode === "table") {
          expect(markup).toContain('class="deckTableSummary"');
          expect(markup).toContain('data-set-symbol="maintenance-window"');
          expect(markup).toContain(
            `<span class="deckTableCardCaption">${title}</span>`,
          );
        } else {
          expect(markup).toContain('class="deckSetSummary"');
          expect(markup.match(/data-pack="maintenance-window"/g)).toHaveLength(1);
        }
        expect(deck).toEqual(originalDeck);
        expect(deck.cards).toEqual([{ cardId: 650, quantity: 3 }]);
        expect(card.title).toBe("Hot-Plug Bay");
      },
    );
  },
);
