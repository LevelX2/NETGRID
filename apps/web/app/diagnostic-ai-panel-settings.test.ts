import { readFileSync } from "node:fs";
import { createElement, Fragment } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CatalogAiHintPanel } from "../features/catalog/CatalogSupportPanels";
import { DeckStrategyProfilePanel } from "../features/decks/DeckStrategyProfilePanel";
import { readCatalogAiInspectorOpen, writeCatalogAiInspectorOpen } from "../features/catalog/catalog-ai-inspector-state";
import { readDeckStrategyProfileOpen, writeDeckStrategyProfileOpen } from "../features/decks/deck-strategy-profile-state";
import type { CatalogAiInspector } from "./ai-hint-inspector-ui";

const setting = vi.hoisted(() => ({ enabled: true }));
vi.mock("../features/settings/ai-detail-information-setting", () => ({
  useAiDetailInformationSetting: () => [setting.enabled, () => true, []],
}));
const optionsSource = readFileSync(new URL("../features/settings/OptionsPanel.tsx", import.meta.url), "utf8");
const inspector: CatalogAiInspector = {
  schemaVersion: "fixture", source: {},
  supportStatus: { aiSupportStatus: "ai_supported", hintFound: true, mechanicalFactsFound: false, warningCount: 0 },
  cardHint: null, mechanicalFacts: null, functionSignals: ["fixture-private-signal"],
  strategyAnchors: [], strategySupportPairs: [], lineSupport: { values: [], classification: [] },
  strategicRole: [], quality: null,
  legacyRoles: { roles: [], planRoles: [], rolesClassification: [], planRolesClassification: [] },
  warnings: { categories: [], descriptorGaps: [], legacyStatus: {}, strategicRoleStatus: {} },
};
function panels(enabled: boolean) {
  setting.enabled = enabled;
  return renderToStaticMarkup(createElement(Fragment, null,
    createElement(CatalogAiHintPanel, { inspector, aiSupportedLabel: "Unterstützt" }),
    createElement(DeckStrategyProfilePanel, { cardCount: 0, deck: {
      deckId: "fixture-deck", deckVersion: "1", name: "Fixture", side: "runner", identityCardId: 1,
      cardPoolSnapshotId: "fixture", formatProfileId: "fixture", cards: [], createdAt: "", updatedAt: "",
    } }),
  ));
}

describe("diagnostic AI panel display settings", () => {
  it("keeps both complete diagnostic panels collapsed by default", () => {
    const html = panels(true);
    expect(html.match(/aria-expanded="false"/g)).toHaveLength(2);
    expect(html).not.toContain("fixture-private-signal");
    const values = new Map<string,string>();
    const storage = { getItem: (key:string) => values.get(key) ?? null, setItem: (key:string,value:string) => { values.set(key,value); } };
    expect(readCatalogAiInspectorOpen(storage)).toBe(false);
    expect(readDeckStrategyProfileOpen(storage)).toBe(false);
    writeCatalogAiInspectorOpen(storage, true);
    expect(readCatalogAiInspectorOpen(storage)).toBe(true);
    expect(readDeckStrategyProfileOpen(storage)).toBe(false);
    writeDeckStrategyProfileOpen(storage, true);
    writeCatalogAiInspectorOpen(storage, false);
    expect(readCatalogAiInspectorOpen(storage)).toBe(false);
    expect(readDeckStrategyProfileOpen(storage)).toBe(true);
  });

  it("adds German explanations to both panel headings", () => {
    const html = panels(true);
    expect(html).toContain("KI-Semantik-Zielmodell");
    expect(html).toContain("Interne strukturierte Merkmale");
    expect(html).toContain("Diagnostisches KI-Deckprofil");
    expect(html).toContain("Interne, nur lokal sichtbare KI-Analyse");
  });

  it("connects both panels to the global AI detail information option", () => {
    expect(panels(false)).toBe("");
    expect(optionsSource).toContain('data-testid="ai-detail-information-toggle"');
    expect(optionsSource).toContain('g("aiDetails")');
  });
});
