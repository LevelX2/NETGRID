import { readStylesheet } from "../test-utils/read-stylesheet";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SELECTABLE_CARD_SETS } from "@netgrid/shared";
import { allCatalogProductSets } from "../features/catalog/catalog-model";

const panelSource = readFileSync(
  new URL("../features/catalog/CatalogPanel.tsx", import.meta.url),
  "utf8",
);
const workspaceSource = readFileSync(
  new URL("../features/catalog/useCatalogWorkspace.ts", import.meta.url),
  "utf8",
);
const deckEditorSource = readFileSync(
  new URL("../features/decks/DeckEditorPanel.tsx", import.meta.url),
  "utf8",
);
const matchStartSource = readFileSync(
  new URL(
    "../features/match-start/MatchStartChoiceSections.tsx",
    import.meta.url,
  ),
  "utf8",
);
const css = readStylesheet(new URL("./globals.css", import.meta.url));

describe("catalog quick search", () => {
  it("renders exactly one search control outside the collapsible advanced filters", () => {
    expect(panelSource.match(/id="catalogSearch"/g)).toHaveLength(1);
    expect(panelSource.indexOf('id="catalogSearch"')).toBeLessThan(
      panelSource.indexOf("{filtersOpen ? ("),
    );
    expect(panelSource).toContain('className="searchBox catalogQuickSearch"');
    expect(panelSource).toContain('onClick={() => onSearch("")}');
  });

  it("connects the compact filter button to its advanced region and active badge", () => {
    expect(panelSource).toContain('aria-controls="catalogAdvancedFilters"');
    expect(panelSource).toContain('id="catalogAdvancedFilters"');
    expect(panelSource).toContain('className="catalogFilterBadge"');
    expect(panelSource).toContain("activeSpecialFilterLabels.length");
  });

  it("resets special filters without clearing the quick search", () => {
    const resetBody = panelSource.slice(
      panelSource.indexOf("const resetSpecialFilters"),
      panelSource.indexOf(
        "\n  return (",
        panelSource.indexOf("const resetSpecialFilters"),
      ),
    );
    expect(resetBody).toContain(
      "onSetSelectionChange(allCatalogProductSets())",
    );
    expect(resetBody).toContain('onSide("all")');
    expect(resetBody).toContain('onRarity("all")');
    expect(resetBody).toContain("onSelectAllTypes()");
    expect(resetBody).not.toContain("onSearch");
  });

  it("includes every selectable set by default and removes obsolete filter controls", () => {
    const selection = allCatalogProductSets();
    expect(Object.keys(selection).sort()).toEqual(
      SELECTABLE_CARD_SETS.map((set) => set.setId).sort(),
    );
    for (const set of SELECTABLE_CARD_SETS)
      expect(selection[set.setId], set.setId).toBe(true);
    expect(workspaceSource).toMatch(
      /useState<CatalogProductSetSelection>\(allCatalogProductSets\)/,
    );
    expect(panelSource).not.toContain('t("blockStatus")');
    expect(panelSource).not.toContain('t("aiHints")');
    expect(panelSource).not.toContain("StatusBadges");
    expect(panelSource).not.toContain("catalogExpertToggle");
    expect(panelSource).not.toContain("statusOptions");
  });

  it("makes Originalset selectable in catalog and deck filters but keeps it locked at match start", () => {
    // The shared picker's behavior is covered in CardSetPicker.test.tsx;
    // these bindings select its direct filter or locked-base match mode.
    for (const source of [panelSource, deckEditorSource]) {
      const picker = source.match(/<CardSetPicker\b[\s\S]*?\/>/)?.[0];
      expect(picker).toBeDefined();
      expect(picker).not.toContain('variant="compact"');
    }
    expect(
      matchStartSource.match(/<CardSetPicker\b[\s\S]*?\/>/)?.[0],
    ).toContain('variant="compact"');
  });

  it("keeps search and filter controls responsive on small viewports", () => {
    expect(css).toContain(".catalogQuickTools");
    expect(css).toContain("flex-basis: 100%;");
    expect(css).toContain(".catalogQuickSearch input");
    expect(css).toContain("width: 100%;");
  });

  it("keeps set and type filters across the full width of the compact controls", () => {
    expect(css).toMatch(/\.catalogControls\s*\{[^}]*display:\s*grid/);
    for (const selector of ["catalogSetPicker", "catalogTypeFilters"])
      expect(css).toMatch(
        new RegExp(`\\.${selector}\\s*\\{[^}]*grid-column:\\s*1\\s*\\/\\s*-1`),
      );
    expect(css).toMatch(
      /\.typeFilterGrid\s*\{[^}]*grid-template-columns:\s*repeat\(5,\s*minmax\(0,\s*1fr\)\)/,
    );
    expect(css).not.toContain(".catalogExpertToggle");
  });
});
