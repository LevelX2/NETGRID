import { describe, expect, it } from "vitest";
import { readStylesheet } from "../../test-utils/read-stylesheet";
import { sealedEditorScrollLayout } from "./SealedEditorStatus";

const styles = readStylesheet(
  new URL("../../app/globals.css", import.meta.url),
).replace(/\s+/g, " ");
const columnSelector =
  ".sealedDeckPanel .deckBuilderGridTableMode .deckListColumn";

function firstRule(selector: string, from = 0): string {
  const start = styles.indexOf(`${selector} {`, from);
  expect(start).toBeGreaterThanOrEqual(0);
  return styles.slice(start, styles.indexOf("}", start));
}

// Model the CSS sticky clamping of an independently scrolling grid item.
// This is an analytical geometry contract, not a browser layout simulation.
function columnTopAtDocumentEnd(
  viewportHeight: number,
  statusBottom: number,
  gridHeight: number,
  followingSpace: number,
  sticky: boolean,
): number {
  const columnHeight = Math.max(320, viewportHeight - statusBottom - 100);
  const gridBottom = viewportHeight - followingSpace;
  const naturalTop = gridBottom - gridHeight;
  if (!sticky) return naturalTop;
  return Math.min(
    Math.max(naturalTop, statusBottom + 6),
    gridBottom - columnHeight,
  );
}

describe("Sealed table scrollport layout contract", () => {
  it.each([
    [900, 158],
    [900, 180],
    [720, 180],
    [600, 180],
  ])(
    "keeps the contained table origin outside the sticky status at document end (viewport=%s, status=%s)",
    (viewportHeight, statusBottom) => {
      // Synthetic input dimensions; baseline CSS makes the board independently
      // scrollable but not sticky. Grid min-height is 100vh - 190px;
      // setup bottom padding 40 + workspace bottom padding 14 + panel border 1.
      const gridHeight = viewportHeight - 190;
      const followingSpace = 55;
      expect(firstRule(".deckBuilderGridTableMode .deckListColumn")).toMatch(
        /overflow:\s*auto/,
      );
      expect(firstRule(".deckBuilderGridTableMode")).toMatch(
        /min-height:\s*calc\(100vh - 190px\)/,
      );
      const rule = firstRule(columnSelector);
      expect(rule).toContain(
        "top: calc(var(--sealed-status-bottom, 0px) + 6px)",
      );
      expect(rule).toContain(
        "height: max(320px, calc(100dvh - var(--sealed-status-bottom, 0px) - 100px))",
      );
      const sticky = /position:\s*sticky/.test(rule);
      const top = columnTopAtDocumentEnd(
        viewportHeight,
        statusBottom,
        gridHeight,
        followingSpace,
        sticky,
      );
      expect(top).toBeGreaterThanOrEqual(statusBottom + 6);
      expect(
        top + Math.max(320, viewportHeight - statusBottom - 100),
      ).toBeLessThanOrEqual(viewportHeight - followingSpace);
    },
  );

  it("recalculates the same offsets for collapsed, expanded, wrapped and nonsticky navigation", () => {
    const collapsed = {
      navigationSticky: true,
      navigationTop: 64,
      navigationHeight: 56,
      statusHeight: 38,
      viewportHeight: 900,
    };
    expect(sealedEditorScrollLayout(collapsed)).toEqual({
      navBottom: 120,
      statusBottom: 158,
      tableScroll: "contained",
    });
    const expanded = { ...collapsed, statusHeight: 60 };
    expect(sealedEditorScrollLayout(expanded)).toEqual({
      navBottom: 120,
      statusBottom: 180,
      tableScroll: "contained",
    });
    const wrapped = { ...expanded, navigationHeight: 104, viewportHeight: 620 };
    expect(sealedEditorScrollLayout(wrapped)).toEqual({
      navBottom: 168,
      statusBottom: 228,
      tableScroll: "document",
    });
    expect(
      sealedEditorScrollLayout({ ...wrapped, navigationSticky: false }),
    ).toEqual({ navBottom: 0, statusBottom: 60, tableScroll: "contained" });
    expect(sealedEditorScrollLayout(collapsed).tableScroll).toBe("contained");
  });

  it("falls back before the current minimum height would override the existing table reserve", () => {
    const measured = {
      navigationSticky: true,
      navigationTop: 64,
      navigationHeight: 56,
      statusHeight: 38,
    };
    expect(
      sealedEditorScrollLayout({ ...measured, viewportHeight: 577 })
        .tableScroll,
    ).toBe("document");
    expect(
      sealedEditorScrollLayout({ ...measured, viewportHeight: 578 })
        .tableScroll,
    ).toBe("contained");
    expect(
      sealedEditorScrollLayout({ ...measured, viewportHeight: 500 })
        .tableScroll,
    ).toBe("document");
    expect(columnTopAtDocumentEnd(500, 158, 320, 55, true)).toBeLessThan(164); // the old 320+16 threshold would be unsafe
  });

  it("keeps measured desktop columns aligned, uses document flow at short or unmeasured desktop heights, and preserves mobile and personal rules", () => {
    expect(
      firstRule(
        ".sealedDeckPanel .deckPreviewColumn, .sealedDeckPanel .deckTableLibraryPanel",
      ),
    ).toContain("top: calc(var(--sealed-status-bottom, 0px) + 6px)");
    const short = styles.indexOf("@media (width > 1180px)");
    const library = firstRule(
      '.sealedEditorWorkspace[data-table-scroll="contained"] .sealedDeckPanel .deckTableLibraryPanel',
      short,
    );
    expect(library).toContain("max-height: calc(100dvh - var(--sealed-status-bottom) - 64px)");
    // The grid bottom constrains sticky children even if the status bar is taller.
    const inset = Number(library.match(/- (\d+)px\)/)?.[1]);
    expect(inset).toBeGreaterThanOrEqual(55 + 6);
    const fallback =
      '.sealedEditorWorkspace:not([data-table-scroll="contained"]) .sealedDeckPanel';
    expect(
      firstRule(`${fallback} .deckBuilderGridTableMode .deckListColumn`, short),
    ).toMatch(/position: static; height: auto; overflow: visible;/);
    expect(firstRule(`${fallback} .deckTableLibraryPanel`, short)).toMatch(
      /position: static; max-height: none;/,
    );
    expect(
      firstRule(
        `${fallback} .deckTableLibraryPanel :is(.deckLibraryList, .deckLibraryOptions)`,
        short,
      ),
    ).toMatch(/max-height: none; overflow: visible;/);
    const mobile = styles.indexOf(
      "@media (max-width: 1180px) { .sealedDeckPanel .deckPreviewColumn",
    );
    expect(mobile).toBeGreaterThan(short);
    expect(firstRule(columnSelector, mobile)).toMatch(
      /position: static; height: auto; overflow: visible;/,
    );
    expect(firstRule(".deckBuilderGridTableMode .deckListColumn")).toMatch(
      /height: calc\(100vh - 190px\); overflow: auto;/,
    );
    expect(
      firstRule(".deckBuilderGridTableMode .deckListColumn"),
    ).not.toContain("sticky");
    expect(
      firstRule(".deckBuilderGridTableMode .deckTableLibraryPanel"),
    ).toContain("top: 0;");
  });
});
