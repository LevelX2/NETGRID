import type { ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";

import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardImagePreferenceContext } from "../cards/card-display-settings";
import { CatalogPanel } from "./CatalogPanel";
import { CatalogCardPresentationsProvider } from "./catalog-card-presentations";
import type { AppLocale } from "../../i18n/locale";
import { allCatalogProductSets } from "./catalog-model";

type PanelCard = NonNullable<ComponentProps<typeof CatalogPanel>["detail"]>;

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
} satisfies PanelCard;

type HtmlNode = DefaultTreeAdapterTypes.Node;
function textOf(node: HtmlNode): string {
  if ("value" in node) return node.value;
  return "childNodes" in node ? node.childNodes.map(textOf).join("") : "";
}
function elements(markup: string, match: (node: DefaultTreeAdapterTypes.Element) => boolean) {
  const found: DefaultTreeAdapterTypes.Element[] = [];
  function visit(node: HtmlNode) {
    if ("tagName" in node && match(node)) found.push(node);
    if ("childNodes" in node) node.childNodes.forEach(visit);
  }
  visit(parseFragment(markup));
  return found;
}
function visibleText(markup: string) {
  return textOf(parseFragment(markup));
}

describe("catalog detail heading", () => {
  it.each([
    ["de", "Bohrkopf", 'Bohrkopf (Boring Bit)'],
    ["fr", "Foret", 'Foret (Boring Bit)'],
    ["en", "Boring Bit", "Boring Bit"],
    ["fr", "Boring Bit", "Boring Bit"],
  ] as const)(
    "shows the expected title in %s with display name %s",
    (cardLanguage, displayTitle, heading) => {
      const markup = renderCatalog(card, "en", cardLanguage, displayTitle);
      expect(elements(markup, (node) => /^h[1-6]$/.test(node.tagName)).map(textOf)).toContain(heading);
      expect(elements(markup, (node) => node.tagName === "button").map(textOf)
        .some((text) => text.startsWith(displayTitle))).toBe(true);
    },
  );
});

it.each([
  ["de", "Ungewöhnlich"],
  ["en", "Uncommon"],
  ["fr", "Peu fréquent"],
] as const)("shows rarity in the %s interface language", (locale, label) => {
  const markup = renderCatalog(
    {
      ...card,
      rarity: { code: "uncommon", labelDe: "Ungewöhnlich", labelEn: "Uncommon" },
    },
    locale,
    "en",
    card.title,
  );
  expect(markup).toContain(`<strong>${label}</strong>`);
});

it.each([
  ["de", "Installkosten", "Stärke"],
  ["en", "Install cost", "Strength"],
  ["fr", "Installation", "Force"],
] as const)(
  "labels card values in the %s interface language",
  (locale, install, strength) => {
    const markup = renderCatalog(card, locale, "en", card.title);
    expect(visibleText(markup)).toContain(`6${install}`);
    expect(visibleText(markup)).toContain(`5${strength}`);
    expect(markup).not.toContain("memoryCost");
  },
);

it.each([
  ["de", "Wartungsfenster – Set-Namen anzeigen"],
  ["en", "Maintenance Window – Show set name"],
  ["fr", "Fenêtre de maintenance – Afficher le nom du set"],
] as const)(
  "identifies the selected set in %s without changing the collector number",
  (locale, label) => {
    const markup = renderCatalog(
      {
        ...card,
        setId: "maintenance-window",
        setName: "Maintenance Window",
        collectorNumber: "MW-C23",
      },
      locale,
      "en",
      card.title,
    );
    const setToggle = elements(markup, (node) => node.tagName === "button" &&
      node.attrs.some((attr) => attr.name === "aria-label" && attr.value === label));
    expect(setToggle).toHaveLength(1);
    expect(markup).toContain('data-pack="maintenance-window"');
    expect(visibleText(markup)).toContain("#MW-C23");
  },
);

it("renders German Node attributes in the filter, card list and detail heading", () => {
  const markup = renderCatalog(
    {
      ...card,
      side: "corp",
      type: "asset",
      subtypes: ["node", "ambush"],
      unique: true,
    },
    "de",
    "en",
    "Boring Bit",
  );

  expect(elements(markup, (node) => node.tagName === "label").map(textOf)
    .some((text) => /^Node\s*\d*$/.test(text.trim()))).toBe(true);
  expect(elements(markup, (node) => node.tagName === "button").map(textOf)
    .some((text) => text.includes("Korp · Node – Hinterhalt – Einzigartig"))).toBe(true);
  expect(visibleText(markup)).toContain("Korp · Node – Hinterhalt – Einzigartig · #P081");
});

it.each([
  ["de", "Tarnung", "Auffällig"],
  ["en", "Stealth", "Noisy"],
] as const)(
  "shows %s subtype names in the catalog list and detail",
  (locale, stealth, noisy) => {
    for (const [subtype, label] of [
      ["stealth", stealth],
      ["noisy", noisy],
    ] as const) {
      const markup = renderCatalog(
        { ...card, subtypes: ["icebreaker", subtype] },
        locale,
        locale,
        card.title,
      );
      expect(elements(markup, (node) => node.tagName === "button").map(textOf)
        .some((text) => text.includes(`Runner · ${locale === "de" ? "Programm" : "Program"} – Icebreaker / ${label}`))).toBe(true);
      expect(visibleText(markup)).toContain(`${label} · #P081`);
    }
  },
);

it("shows the German Wartungsfenster type names in the list and details", () => {
  const markup = renderCatalog(
    {
      ...card,
      catalogCardId: 674,
      title: "Aktentresor",
      side: "corp",
      type: "asset",
      subtypes: ["node", "ambush"],
      setId: "maintenance-window",
      setName: "Wartungsfenster",
      collectorNumber: "MW-C23",
    },
    "de",
    "de",
    "Aktentresor",
  );

  expect(elements(markup, (node) => node.tagName === "button").map(textOf)
    .some((text) => text.includes("Korp · Datenknoten – Hinterhalt"))).toBe(true);
  expect(visibleText(markup)).toContain("Korp · Datenknoten – Hinterhalt · #MW-C23");
});

it("starts the selected card image with priority before the detail arrives", () => {
  const markup = renderCatalog(
    {
      ...card,
      catalogCardId: 674,
      title: "Records Vault",
      side: "corp",
      type: "asset",
      localizedTitles: { de: "Aktentresor" },
    },
    "de",
    "de",
    "Aktentresor",
    null,
  );
  expect(elements(markup, (node) => node.tagName === "button").map(textOf)
    .some((text) => text.startsWith("Aktentresor"))).toBe(true);
  expect(markup).toContain("Kartendetails werden geladen");
  expect(markup).toContain('aria-label="Proteus – Set-Namen anzeigen"');
  const image = markup
    .match(/<img[^>]+>/g)
    ?.find((tag) => tag.includes("/api/card-images/674"));
  expect(image).toContain("variant=preview");
  expect(image).toContain('loading="eager"');
});

function renderCatalog(
  card: PanelCard & { localizedTitles?: { de?: string } },
  locale: AppLocale,
  cardLanguage: AppLocale,
  displayTitle: string,
  detail: PanelCard | null = card,
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      messages={{ de, en, fr }[locale]}
      timeZone="UTC"
    >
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
            detail={detail}
            detailError={false}
            filters={null}
            resultStatus="ready"
            search=""
            side="all"
            setAddons={allCatalogProductSets()}
            setCounts={{}}
            selectedId={card.catalogCardId}
            filtersOpen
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
            onRetry={vi.fn()}
          />
        </CatalogCardPresentationsProvider>
      </CardImagePreferenceContext.Provider>
    </IntlProvider>,
  );
}
