import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";

import en from "../../messages/en.json";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { CatalogPanel } from "./CatalogPanel";
import { CatalogCardPresentationsProvider } from "./catalog-card-presentations";
import { allCatalogProductSets } from "./catalog-model";

const card = {
  catalogCardId: 139,
  title: "Boring Bit",
  side: "runner",
  type: "program",
  subtypes: ["icebreaker", "worm"],
  faction: "onr_proteus",
  setId: "proteus",
  setName: "Proteus",
  collectorNumber: "P081",
  text: "[2]: Break wall subroutine.",
  numeric: { installCost: 6, memoryCost: 1, strength: 5 },
  engineCardId: 139,
  blockReasons: [],
} satisfies NonNullable<ComponentProps<typeof CatalogPanel>["detail"]>;

describe("catalog detail heading", () => {
  it.each([
    ["de", "Bohrkopf", 'Bohrkopf<span lang="en"> (Boring Bit)</span>'],
    ["fr", "Foret", 'Foret<span lang="en"> (Boring Bit)</span>'],
    ["en", "Boring Bit", "Boring Bit"],
    ["fr", "Boring Bit", "Boring Bit"],
  ] as const)(
    "shows the expected title in %s with display name %s",
    (cardLanguage, displayTitle, heading) => {
      const markup = renderToStaticMarkup(
        <IntlProvider locale="en" messages={en} timeZone="UTC">
          <CardImagePreferenceContext.Provider
            value={{
              cardLanguage,
              cardImageSourcePreference: "netgrid",
              showSetBadges: true,
            }}
          >
            <CatalogCardPresentationsProvider
              value={{
                [card.catalogCardId]: {
                  title: card.title,
                  localizations: {
                    [cardLanguage]: {
                      title: displayTitle,
                      rulesText: card.text,
                    },
                  },
                },
              }}
            >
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
                selectedId={card.catalogCardId}
                filtersOpen={false}
                rarityCounts={{
                  all: 1,
                  common: 0,
                  uncommon: 0,
                  rare: 0,
                  vital: 0,
                }}
                rarityFilter="all"
                typeCounts={{}}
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
                onSearch={vi.fn()}
                onSide={vi.fn()}
                onSetSelectionChange={vi.fn()}
                onSelect={vi.fn()}
                onFiltersOpen={vi.fn()}
                onRarity={vi.fn()}
                onTypeFilter={vi.fn()}
                onSelectAllTypes={vi.fn()}
                onClearTypeFilters={vi.fn()}
              />
            </CatalogCardPresentationsProvider>
          </CardImagePreferenceContext.Provider>
        </IntlProvider>,
      );

      expect(markup).toContain(`<h3>${heading}</h3>`);
      expect(markup).toContain(`<strong>${displayTitle}</strong>`);
    },
  );
});
