import { readFileSync } from "node:fs";

import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { DeckEditorPanel } from "./DeckEditorPanel";
import en from "../../messages/en.json";
import { describe, expect, it, vi } from "vitest";

import { deckEditorControls } from "./deck-editor-controls";
import { initialDeckLibraryFilters } from "./deck-library-filters";

const panelSource = readFileSync(
  new URL("./DeckEditorPanel.tsx", import.meta.url),
  "utf8",
);

function renderCopyPanel(phase: "loading" | "error", account: boolean) {
  const props: ComponentProps<typeof DeckEditorPanel> = {
    ...deckEditorControls("list", vi.fn(), initialDeckLibraryFilters(), vi.fn(), vi.fn(), account, vi.fn(async () => true)),
    localDecks: [], selectedDeck: null, selectedDeckDirty: false, storagePath: "",
    validation: null, validatedSnapshot: null, playableCards: [], cardDetailsById: {},
    catalogStatus: "ready", onRetryCatalog: vi.fn(), importText: "", exportText: "",
    onCreateEmpty: vi.fn(), onSelectDeck: vi.fn(), onUpdateDeck: vi.fn(), onSave: vi.fn(),
    onUpdateQuantity: vi.fn(), onDuplicate: vi.fn(), onDelete: vi.fn(), onValidate: vi.fn(),
    onUseForMatch: vi.fn(), onExport: vi.fn(), onImportText: vi.fn(), onImport: vi.fn(),
    standardDecks: [], standardDeckCatalogPhase: phase,
  };
  return renderToStaticMarkup(createElement(IntlProvider, {
    locale: "en", messages: en, timeZone: "UTC",
    children: createElement(DeckEditorPanel, props),
  }));
}

describe("standard deck copy UI contract", () => {
  it("keeps the copy entry visible for signed-in players while the catalog loads or fails", () => {
    const labels = en.Decks.editor;
    const findButton = (html: string, label: string) =>
      [...html.matchAll(/<button\b[^>]*>[\s\S]*?<\/button>/g)]
        .filter(([tag]) => tag.replace(/<[^>]+>/g, "").trim() === label);
    for (const phase of ["loading", "error"] as const) {
      const label = phase === "loading" ? labels.standardLoading : labels.copyStandard;
      const markup = renderCopyPanel(phase, true);
      const copy = findButton(markup, label);
      expect(copy).toHaveLength(1);
      expect(copy[0]![0].split(">")[0]).toMatch(/\bdisabled(?:=|\s|$)/);
      expect(findButton(renderCopyPanel(phase, false), label)).toHaveLength(0);
      if (phase === "error") {
        expect(markup.replace(/<[^>]+>/g, "")).toContain(labels.standardErrorSentence);
        expect(findButton(markup, labels.retry)).toHaveLength(1);
      }
    }
    expect(panelSource).toContain("onClick={onReloadStandardDecks}");
  });

  it("offers standard copies only with account access while keeping reload available", () => {
    const reload = vi.fn(),
      copy = vi.fn(),
      filters = initialDeckLibraryFilters();
    const guest = deckEditorControls(
      "list",
      vi.fn(),
      filters,
      vi.fn(),
      reload,
      false,
      copy,
    );
    const personal = deckEditorControls(
      "list",
      vi.fn(),
      filters,
      vi.fn(),
      reload,
      true,
      copy,
    );
    expect(guest).not.toHaveProperty("onCopyStandard");
    expect(personal.onCopyStandard).toBe(copy);
    guest.onReloadStandardDecks();
    personal.onReloadStandardDecks();
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it("reuses the selected standard guide and its maintenance state in the copy flow", () => {
    expect(panelSource).toContain("standardDeckGuideControlState");
    expect(panelSource).toContain("selectedStandardCopy.guideStatus");
    expect(panelSource).toContain("<StandardDeckGuideDialog");
    expect(panelSource).toContain(
      "t(`guide.${standardCopyGuideControl.status}`)",
    );
    expect(panelSource).toContain("setStandardCopyGuideOpen(false)");
  });
});
