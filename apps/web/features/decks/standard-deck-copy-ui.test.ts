import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import { deckEditorControls } from "./deck-editor-controls";
import { initialDeckLibraryFilters } from "./deck-library-filters";

const panelSource = readFileSync(
  new URL("./DeckEditorPanel.tsx", import.meta.url),
  "utf8",
);

describe("standard deck copy UI contract", () => {
  it("keeps the copy entry visible for signed-in players while the catalog loads or fails", () => {
    expect(panelSource).toContain("{onCopyStandard ? (");
    expect(panelSource).not.toContain(
      "{onCopyStandard && standardDecks.length > 0 ? (",
    );
    expect(panelSource).toContain("disabled={standardDecks.length === 0}");
    expect(panelSource).toContain('t("standardLoading")');
    expect(panelSource).toContain('t("standardErrorSentence")');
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
