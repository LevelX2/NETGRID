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
import { CardImagePreferenceContext, CardSetBadgeScopeContext } from "./card-display-settings";
import { CatalogCardPresentationsProvider } from "../catalog/catalog-card-presentations";
import { CatalogCardPreview } from "../catalog/CatalogCardPreview";
import { DeckBuilderPreview, DeckLibraryCard, DeckTableLibraryCard } from "../decks/DeckBuilderCards";
import { DeckEditorPanel } from "../decks/DeckEditorPanel";
import { initialDeckLibraryFilters } from "../decks/deck-library-filters";
import type { EditableDeck } from "../decks/deck-table-model";
import type { CardSetBadgeMode, CardDisplayMode } from "../settings/settings-model";
import type { DisplayVisibleCard } from "./card-view-model";
import type { CatalogDeckCard } from "../catalog/catalog-types";
import type { PublicCardPresentationsById } from "./public-card-presentation";
import { readStylesheet } from "../../test-utils/read-stylesheet";

const messages = { de, en, fr };
const noop = () => undefined;
const visible: DisplayVisibleCard = { instanceId: "visible", definitionId: 115, known: true, title: "Doppelganger Antibody", type: "program", setId: "originalset-v1", setDetailLabel: "Original Set #115" };
const card: CatalogDeckCard = { catalogCardId: 999001, title: "Own rarity fixture", side: "corp", type: "ice", subtypes: ["wall"], unique: false, faction: "neutral", setId: "originalset-v1", setName: "Original", collectorNumber: "1", numeric: { rezCost: 2, strength: 1 }, text: "Own synthetic text", rarity: { code: "common", labelDe: "Häufig" }, statuses: { playable: true, catalog_ready: true, deck_legal: true } };
const draft: EditableDeck = { deckId: "draft", deckVersion: "1", name: "Fixture deck", side: "corp", identityCardId: 3, cardPoolSnapshotId: "pool", formatProfileId: "unlimited", cards: [{ cardId: card.catalogCardId, quantity: 1 }], createdAt: "2026-12-28", updatedAt: "2026-12-28" };
function render(node: React.ReactNode, options: { mode?: CardSetBadgeMode | undefined; sealed?: boolean; legacyVisible?: boolean; locale?: keyof typeof messages; presentations?: PublicCardPresentationsById } = {}) {
  const locale = options.locale ?? "en";
  return renderToStaticMarkup(<IntlProvider locale={locale} messages={messages[locale]} timeZone="UTC"><CatalogCardPresentationsProvider value={options.presentations ?? {}}><CardImagePreferenceContext.Provider value={{ cardLanguage: locale, cardImageSourcePreference: "netgrid", showSetBadges: options.legacyVisible ?? true, setBadgeMode: options.mode }}><CardSetBadgeScopeContext.Provider value={options.sealed ?? false}>{node}</CardSetBadgeScopeContext.Provider></CardImagePreferenceContext.Provider></CatalogCardPresentationsProvider></IntlProvider>);
}
const symbolModes = (html: string) => [...html.matchAll(/data-symbol-color-mode="([^"]+)"/g)].map((match) => match[1]);
const rarities = (html: string) => [...html.matchAll(/data-rarity-symbol="([^"]+)"/g)].map((match) => match[1]);

describe("actual edition symbols and known rarity", () => {
  it("retains six distinct filled motifs in the same frame and uses real distinct palettes, including a neutral missing value", () => {
    const paths = SELECTABLE_CARD_SETS.map(({setId}) => renderToStaticMarkup(<CardSetSymbol setId={setId} />));
    expect(new Set(paths.map(html => html.match(/<path[^>]+>/g)?.at(-1))).size).toBe(6);
    expect(paths.every(html => html.includes('viewBox="0 0 32 32"') && html.includes('stroke-width="1.15"'))).toBe(true);
    const common = renderToStaticMarkup(<CardSetSymbol setId="originalset-v1" colorMode="rarity" rarity="common" />);
    expect(common).toContain('fill="#08090b"');
    expect(common).toContain('stroke="#e4e9ef"');
    const metall = renderToStaticMarkup(<><CardSetSymbol setId="originalset-v1" colorMode="rarity" rarity="uncommon" /><CardSetSymbol setId="originalset-v1" colorMode="rarity" rarity="rare" /></>);
    expect(metall).toContain('#adb8c5');
    expect(metall).toContain('#c99a3f');
    const gradientIds = [...metall.matchAll(/<linearGradient id="([^"]+)"/g)].map(match => match[1]);
    expect(new Set(gradientIds).size).toBe(2);
    for (const id of gradientIds) expect(metall).toContain(`fill="url(#${id})"`);
    expect(renderToStaticMarkup(<CardSetSymbol setId="originalset-v1" colorMode="rarity" rarity="vital" />)).toContain('#b67af3');
    const missing = renderToStaticMarkup(<CardSetSymbol setId="originalset-v1" colorMode="rarity" />);
    expect(rarities(missing)).toEqual(["unknown"]);
    expect(missing).toContain('#81909f');
    expect(missing).not.toContain('linearGradient');
  });
  it.each(["placeholder", "text-card", "compact"] as const)("keeps the existing board symbol position and hides all edition cues for hidden/back cards in %s", (displayMode: CardDisplayMode) => {
    const presentations = { 115: { title: visible.title!, setId: "originalset-v1", rarityCode: "rare" } };
    const shown = render(<CardView card={visible} displayMode={displayMode} />, {mode:"rarity", presentations});
    expect(rarities(shown)).toEqual(["rare"]);
    expect(shown).toContain('data-short-art="true"');
    expect(shown).toMatch(/aria-label="[^"]*Rarity: Rare/);
    for (const card of [{...visible, known:false, rarityCode:"rare"}, {...visible, rarityCode:"rare"}]) {
      const hidden = render(<CardView card={{...card, rulesText:"Example rules"}} displayMode={displayMode} {...(card.known ? {forceCardBack:"runner" as const} : {})} />, {mode:"rarity", presentations});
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
    const html = render(<CardView card={known} displayMode="placeholder" />, {mode:"rarity", presentations:{622:{title:"Ice",setId:"proteus",rarityCode:"rare"}}});
    expect(html).toContain('data-split-ice="true"');
    expect(rarities(html)).toEqual(["unknown"]);
    expect(html).toContain(en.Settings.cardImages.badgeRarityUnknown);
    expect(html).not.toContain("Rarity: Rare");
  });
  it.each(["de", "en", "fr"] as const)("gives the preview an accessible non-color rarity label in %s", locale => {
    const html = render(<CatalogCardPreview card={{...visible, rarityCode:"vital"}} />, {mode:"rarity", locale});
    expect(rarities(html)).toEqual(["vital"]);
    expect(html).toContain(`${messages[locale].Catalog.rarity}: ${messages[locale].Catalog.rarityFilter.vital}`);
  });
  it("keeps explicit Set/hidden behavior on the normal board and catalog preview", () => {
    for (const node of [<CardView card={{...visible, rarityCode:"uncommon"}} displayMode="text-card" />, <CatalogCardPreview card={{...visible, rarityCode:"uncommon"}} />]) {
      expect(symbolModes(render(node))).toEqual(["set"]);
      expect(symbolModes(render(node,{mode:"set",sealed:true}))).toEqual(["set"]);
      expect(symbolModes(render(node,{mode:"hidden"}))).toEqual([]);
      expect(symbolModes(render(node,{legacyVisible:false,sealed:true}))).toEqual([]);
      expect(rarities(render(node,{mode:"rarity"}))).toEqual(["uncommon"]);
    }
  });
  it("uses the edition rarity, not a Vital-pack origin, and keeps quantity and costs in the real deck card surfaces", () => {
    const origin = { quantity: 2, booster: 0, vital: 2 };
    const props = { card, detail: card, quantity: 1, poolOrigin: origin, selected: true, onSelect: noop };
    for (const component of [<DeckLibraryCard {...props} onAdd={noop} onRemove={noop} />, <DeckTableLibraryCard {...props} overlapped={false} stackIndex={1} />, <DeckBuilderPreview card={card} detail={card} quantity={1} poolOrigin={origin} onAdd={noop} onRemove={noop} />]) {
      const html = render(component,{sealed:true});
      expect(rarities(html)).toEqual(["common"]);
      expect(html).toContain("Rarity: Common");
      expect(html).not.toContain('data-rarity-symbol="vital"');
      expect(html).toContain('data-testid="sealed-pool-origin"');
      expect(html).toContain('data-split-ice="true"');
    }
  });
  it("keeps the actual text fallback in its title row, with the printed metric independent", () => {
    const html = render(<CardTextPreview title="Fixture" cardType="ice" metricLine="Rez 2" density="table" editionSymbol={<CardSetSymbol setId="originalset-v1" colorMode="rarity" rarity="common" />} />);
    expect(html).toContain("cardTextPreviewTitleRow");
    expect(rarities(html)).toEqual(["common"]);
    expect(html).toContain("Rez 2");
  });
  it.each([false,true])("honors context defaults and all three explicit modes in the actual editor, Sealed=%s", sealed => {
    for (const mode of ["list","table"] as const) for (const preference of [undefined,"set","rarity","hidden"] as const) {
      const html = render(<DeckEditorPanel mode={mode} onModeChange={noop} filters={initialDeckLibraryFilters()} onFiltersChange={noop} localDecks={[draft]} selectedDeck={draft} selectedDeckDirty={false} storagePath="" validation={null} validatedSnapshot={null} playableCards={[card]} cardDetailsById={{999001:card}} catalogStatus="ready" onRetryCatalog={noop} importText="" exportText="" onCreateEmpty={noop} onSelectDeck={noop} onUpdateDeck={noop} onSave={noop} onUpdateQuantity={noop} onDuplicate={noop} onDelete={noop} onValidate={noop} onUseForMatch={noop} onExport={noop} onImportText={noop} onImport={noop} {...(sealed ? {sealedContext:{requiredSides:["corp"],origins:{999001:{quantity:2,booster:0,vital:2}},registerDisabled:false}} : {})} />, {mode:preference});
      const expected = preference ?? (sealed ? "rarity" : "set");
      const modes = symbolModes(html);
      if (expected === "hidden") expect(modes).toEqual([]);
      else {
        expect(modes.length).toBeGreaterThan(0);
        expect(new Set(modes)).toEqual(new Set([expected]));
      }
      if (expected === "rarity") expect(rarities(html).every(value => value === "common")).toBe(true);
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
