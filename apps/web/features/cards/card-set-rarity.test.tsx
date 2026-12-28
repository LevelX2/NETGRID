import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { SELECTABLE_CARD_SETS } from "@netgrid/shared";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { CardSetSymbol } from "./CardSetSymbol";
import { CardView } from "./CardView";
import { CardTextPreview } from "./CardTextPreview";
import { CardImagePreferenceContext } from "./card-display-settings";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CatalogCardPreview } from "../catalog/CatalogCardPreview";
import { DeckBuilderPreview, DeckLibraryCard, DeckTableLibraryCard } from "../decks/DeckBuilderCards";
import { DeckEditorPanel } from "../decks/DeckEditorPanel";
import { initialDeckLibraryFilters } from "../decks/deck-library-filters";
import type { EditableDeck } from "../decks/deck-table-model";
import type { CardDisplayMode } from "../settings/settings-model";
import type { DisplayVisibleCard } from "./card-view-model";
import type { CatalogDeckCard } from "../catalog/catalog-types";
import type { PublicCardPresentationsById } from "./public-card-presentation";
import { readStylesheet } from "../../test-utils/read-stylesheet";

const messages = { de, en, fr };
const noop = () => undefined;
const visible: DisplayVisibleCard = { instanceId: "visible", definitionId: 115, known: true, title: "Doppelganger Antibody", type: "program", setId: "originalset-v1", setDetailLabel: "Original Set #115" };
const card: CatalogDeckCard = { catalogCardId: 999001, title: "Own rarity fixture", side: "corp", type: "ice", subtypes: ["wall"], unique: false, faction: "neutral", setId: "originalset-v1", setName: "Original", collectorNumber: "1", numeric: { rezCost: 2, strength: 1 }, text: "Own synthetic text", rarity: { code: "common", labelDe: "Häufig" }, statuses: { playable: true, catalog_ready: true, deck_legal: true } };
const draft: EditableDeck = { deckId: "draft", deckVersion: "1", name: "Fixture deck", side: "corp", identityCardId: 3, cardPoolSnapshotId: "pool", formatProfileId: "unlimited", cards: [{ cardId: card.catalogCardId, quantity: 1 }], createdAt: "2026-12-28", updatedAt: "2026-12-28" };
function render(node: React.ReactNode, options: { showSetBadges?: boolean; locale?: keyof typeof messages; presentations?: PublicCardPresentationsById } = {}) {
  const locale = options.locale ?? "en";
  return renderToStaticMarkup(<IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><CatalogCardPresentationsProvider value={options.presentations ?? {}}><CardImagePreferenceContext.Provider value={{ cardLanguage: locale, cardImageSourcePreference: "netgrid", showSetBadges: options.showSetBadges ?? true }}>{node}</CardImagePreferenceContext.Provider></CatalogCardPresentationsProvider></IntlProvider>);
}
const rarities = (html: string) => [...html.matchAll(/data-rarity-symbol="([^"]+)"/g)].map((match) => match[1]);

describe("actual edition symbols and known rarity", () => {
  it("draws only the hourglass and its contrasting outline in each rarity", () => {
    const paths = (rarity: string) =>
      renderToStaticMarkup(
        <CardSetSymbol setId="maintenance-window" rarity={rarity} />,
      ).match(/<path[^>]+>/g)!;
    const common = paths("common");
    const uncommon = paths("uncommon");
    for (const pair of [common, uncommon, paths("rare"), paths("vital")]) {
      expect(pair).toHaveLength(2);
      expect(pair[0]).toContain('fill="none"');
      expect(pair[0]!.match(/ d="[^"]+"/)?.[0]).toBe(pair[1]!.match(/ d="[^"]+"/)?.[0]);
    }
    expect(common.at(-1)).toContain('fill="#08090b"');
    expect(common.at(-2)).toContain('stroke="#e4e9ef"');
    expect(uncommon.at(-1)).toContain('fill="url(#');
  });
  it("retains six distinct freestanding motifs and distinct palettes, including a neutral missing value", () => {
    const paths = SELECTABLE_CARD_SETS.map(({setId}) => renderToStaticMarkup(<CardSetSymbol setId={setId} />));
    expect(new Set(paths.map(html => html.match(/<path[^>]+>/g)?.at(-1))).size).toBe(6);
    expect(paths.every(html => html.includes('viewBox="0 0 32 32"') && html.includes('stroke-width="1.15"'))).toBe(true);
    const common = renderToStaticMarkup(<CardSetSymbol setId="originalset-v1" rarity="common" />);
    expect(common).toContain('fill="#08090b"');
    expect(common).toContain('stroke="#e4e9ef"');
    const metall = renderToStaticMarkup(<><CardSetSymbol setId="originalset-v1" rarity="uncommon" /><CardSetSymbol setId="originalset-v1" rarity="rare" /></>);
    expect(metall).toContain('#adb8c5');
    expect(metall).toContain('#c99a3f');
    const gradientIds = [...metall.matchAll(/<linearGradient id="([^"]+)"/g)].map(match => match[1]);
    expect(new Set(gradientIds).size).toBe(2);
    for (const id of gradientIds) expect(metall).toContain(`fill="url(#${id})"`);
    expect(renderToStaticMarkup(<CardSetSymbol setId="originalset-v1" rarity="vital" />)).toContain('#b67af3');
    const missing = renderToStaticMarkup(<CardSetSymbol setId="originalset-v1" />);
    expect(rarities(missing)).toEqual(["unknown"]);
    expect(missing).toContain('#81909f');
    expect(missing).not.toContain('linearGradient');
  });
  it.each(["placeholder", "text-card", "compact"] as const)("keeps the existing board symbol position and hides all edition cues for hidden/back cards in %s", (displayMode: CardDisplayMode) => {
    const presentations = { 115: { title: visible.title!, setId: "originalset-v1", rarityCode: "rare" } };
    const shown = render(<CardView card={visible} displayMode={displayMode} />, {presentations});
    expect(rarities(shown)).toEqual(["rare"]);
    expect(shown).toContain('data-short-art="true"');
    expect(shown).toMatch(/aria-label="[^"]*Rarity: Rare/);
    for (const card of [{...visible, known:false, rarityCode:"rare"}, {...visible, rarityCode:"rare"}]) {
      const hidden = render(<CardView card={{...card, rulesText:"Example rules"}} displayMode={displayMode} {...(card.known ? {forceCardBack:"runner" as const} : {})} />, {presentations});
      expect(hidden).not.toContain("cardRulesPreview");
      expect(hidden).not.toContain("data-set-symbol");
      expect(hidden).not.toContain("data-rarity-symbol");
      expect(hidden).not.toContain("edition-rarity-");
      expect(hidden).not.toContain("Original Set #115");
      expect(hidden).not.toContain("Rarity: Rare");
    }
  });
  it.each(["wall", "code_gate"] as const)("keeps ICE split-frame origin and exact edition mismatch neutral for %s", subtype => {
    const known = {...visible, definitionId: 622, setId:"maintenance-window", type:"ice" as const, printedSubtypes:[subtype]};
    const html = render(<CardView card={known} displayMode="placeholder" />, {presentations:{622:{title:"Ice",setId:"proteus",rarityCode:"rare"}}});
    expect(html).toContain('data-split-ice="true"');
    expect(rarities(html)).toEqual(["unknown"]);
    expect(html).toContain(en.Settings.cardImages.badgeRarityUnknown);
    expect(html).not.toContain("Rarity: Rare");
  });
  it.each(["de", "en", "fr"] as const)("gives the preview an accessible non-color rarity label in %s", locale => {
    const html = render(<CatalogCardPreview card={{...visible, rarityCode:"vital"}} />, {locale});
    expect(rarities(html)).toEqual(["vital"]);
    expect(html).toContain(`${messages[locale].Catalog.rarity}: ${messages[locale].Catalog.rarityFilter.vital}`);
  });
  it("uses rarity on board and catalog cards unless symbols are hidden", () => {
    for (const node of [<CardView card={{...visible, rarityCode:"uncommon"}} displayMode="text-card" />, <CatalogCardPreview card={{...visible, rarityCode:"uncommon"}} />]) {
      expect(rarities(render(node))).toEqual(["uncommon"]);
      const hidden = render(node, { showSetBadges: false });
      expect(hidden).not.toContain("data-set-symbol");
      expect(hidden).not.toContain("Rarity: Uncommon");
    }
  });
  it("uses the edition rarity, not a Vital-pack origin, and keeps quantity and costs in the real deck card surfaces", () => {
    const origin = { quantity: 2, booster: 0, vital: 2 };
    const props = { card, detail: card, quantity: 1, poolOrigin: origin, selected: true, onSelect: noop };
    for (const component of [<DeckLibraryCard {...props} onAdd={noop} onRemove={noop} />, <DeckTableLibraryCard {...props} overlapped={false} stackIndex={1} />, <DeckBuilderPreview card={card} detail={card} quantity={1} poolOrigin={origin} onAdd={noop} onRemove={noop} />]) {
      const html = render(component);
      expect(rarities(html)).toEqual(["common"]);
      expect(html).toContain("Rarity: Common");
      expect(html).not.toContain('data-rarity-symbol="vital"');
      expect(html).toContain('data-testid="sealed-pool-origin"');
      expect(html).toContain('data-split-ice="true"');
    }
  });
  it("keeps the actual text fallback in its title row, with the printed metric independent", () => {
    const html = render(<CardTextPreview title="Fixture" cardType="ice" metricLine="Rez 2" density="table" editionSymbol={<CardSetSymbol setId="originalset-v1" rarity="common" />} />);
    expect(html).toContain("cardTextPreviewTitleRow");
    expect(rarities(html)).toEqual(["common"]);
    expect(html).toContain("Rez 2");
  });
  it.each([false,true])("uses rarity or hides the symbols in the actual editor, Sealed=%s", sealed => {
    for (const mode of ["list","table"] as const) for (const showSetBadges of [true, false]) {
      const html = render(<DeckEditorPanel mode={mode} onModeChange={noop} filters={initialDeckLibraryFilters()} onFiltersChange={noop} localDecks={[draft]} selectedDeck={draft} selectedDeckDirty={false} storagePath="" validation={null} validatedSnapshot={null} playableCards={[card]} cardDetailsById={{999001:card}} catalogStatus="ready" onRetryCatalog={noop} importText="" exportText="" onCreateEmpty={noop} onSelectDeck={noop} onUpdateDeck={noop} onSave={noop} onUpdateQuantity={noop} onDuplicate={noop} onDelete={noop} onValidate={noop} onUseForMatch={noop} onExport={noop} onImportText={noop} onImport={noop} {...(sealed ? {sealedContext:{requiredSides:["corp"],origins:{999001:{quantity:2,booster:0,vital:2}},registerDisabled:false}} : {})} />, { showSetBadges });
      if (showSetBadges) {
        expect(new Set(rarities(html))).toEqual(new Set(["common"]));
      } else {
        expect(html).not.toContain("data-set-symbol");
        expect(rarities(html)).toEqual([]);
      }
    }
  });
  it("retains existing card sizes and position contracts for costs, split ICE and Antibody", () => {
    const styles = readStylesheet(new URL("../../app/globals.css", import.meta.url));
    expect(styles).toMatch(/--set-symbol-width:\s*clamp\(min\(18%, 10px\), 12%, 40px\)/);
    expect(styles).toMatch(/\.cardSetSymbol\[data-split-ice\]\s*\{[^}]*--set-symbol-bottom:\s*6\.5%/);
    expect(styles).toMatch(/\.cardSetSymbol\[data-short-art\]\s*\{[^}]*--set-symbol-bottom:\s*60%/);
    expect(styles).toMatch(/\.cardImageFace:has\(> \.cardSetSymbol:not\(\[data-split-ice\]\)\) ~ \.cardBadgeLayout\s*\{[^}]*right:\s*calc\(10% \+ var\(--set-symbol-width\)\)/);
    expect(styles).toMatch(/\.cardSetSymbol\s*\{[^}]*pointer-events:\s*none/);
  });
});
