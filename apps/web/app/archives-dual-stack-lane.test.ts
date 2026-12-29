import { markupText, markupAttributes } from "../test-utils/markup";
import { readStylesheet } from "../test-utils/read-stylesheet";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { Side, VisibleCard } from "@netgrid/shared";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";

import { ArchivesDualStackLane } from "../features/game-board/ArchivesDualStackLane";
import de from "../messages/de.json";

const globalsCss = readStylesheet(new URL("./globals.css", import.meta.url));

const archiveCards = (count: number, faceup: boolean): VisibleCard[] =>
  Array.from({ length: count }, (_, index) => ({
    instanceId: `${faceup ? "open" : "concealed"}-${index}`,
    title: `${faceup ? "Public" : "Private"} archive card ${index}`,
    known: true,
    rezzed: faceup,
    type: "operation",
  }));

function renderArchives(
  viewerSide: Side,
  visibleCards: VisibleCard[],
  totalArchivesCount = visibleCards.length,
) {
  return renderToStaticMarkup(
    createElement(IntlProvider, {
      locale: "de",
      messages: de,
      timeZone: "UTC",
      children: createElement(ArchivesDualStackLane, {
        viewerSide,
        visibleCards,
        totalArchivesCount,
        collapsed: false,
        displayMode: "compact",
        selectedContext: null,
        actionDisabled: false,
        cardActionsFor: () => [],
        fieldChoiceCardProps: () => ({}),
        actionLabelForAction: () => {
          throw new Error("Unexpected card action in Archives display fixture");
        },
        onAction: () => {},
        onFocus: () => {},
        onActionContextSelect: () => {},
        enrichCard: (card) => card,
      }),
    }),
  );
}

describe("Archives card flow", () => {
  it("continues nine public and three concealed cards in one wrapping flow", () => {
    const markup = renderArchives("corp", [
      ...archiveCards(9, true),
      ...archiveCards(3, false),
    ]);

    expect(markup.match(/class="archivesOverlapRow"/g)).toHaveLength(1);
    expect(markup.match(/class="cardSlot"/g)).toHaveLength(12);
    expect(markup).toContain("--archive-visible-steps:11");
    const text = markupText(markup);
    const titles = [...archiveCards(9, true), ...archiveCards(3, false)].map(card => card.title!);
    expect(titles.every(title => text.includes(title))).toBe(true);
    expect(text.indexOf("Public archive card 8")).toBeLessThan(text.indexOf("Private archive card 0"));
    expect(markupAttributes(markup, "button", "aria-label")).toContain(de.Board.archives.showBacks);
  });

  it("keeps the Corp toggle available when every card is concealed", () => {
    const markup = renderArchives("corp", archiveCards(3, false));

    expect(markupAttributes(markup, "button", "aria-label")).toContain(de.Board.archives.showBacks);
    expect(markup).toContain("Private archive card 0");
  });

  it("uses anonymous backs for the Runner's concealed cards in the same flow", () => {
    const markup = renderArchives("runner", archiveCards(9, true), 12);

    expect(markup.match(/class="archivesOverlapRow"/g)).toHaveLength(1);
    expect(markup.match(/class="cardSlot"/g)).toHaveLength(12);
    expect(markup.match(/hiddenBack corpHiddenBack/g)).toHaveLength(3);
    expect(markup).not.toContain("Private archive card");
    expect(markup).not.toContain("archivesViewToggle");
  });

  it("preserves separate overflow counts in the shared flow", () => {
    const markup = renderArchives("corp", [
      ...archiveCards(21, true),
      ...archiveCards(20, false),
    ]);

    expect(markup.match(/class="cardSlot"/g)).toHaveLength(36);
    expect(markup).toContain('class="archivesOverflowBadge">+3</span>');
    expect(markup).toContain('class="archivesOverflowBadge">+2</span>');
    expect(markup).not.toContain("Public archive card 18");
    expect(markup).not.toContain("Private archive card 18");
  });
});

describe("corp server width contract", () => {
  it("keeps empty Archives and HQ content-sized", () => {
    expect(globalsCss).not.toMatch(
      /\.server\[data-server-id="archives"\]\s*\{[^}]*flex:\s*1/s,
    );
    expect(globalsCss).toMatch(
      /\.server\[data-server-id="archives"\]:has\(\.archivesDualStack\)/,
    );
    expect(globalsCss).toMatch(
      /\.corpHqServer\s*\{[^}]*flex:\s*0 1 auto[^}]*width:\s*fit-content/s,
    );
    expect(globalsCss).toMatch(
      /\.fixedZoneCards\.corpHqHandCards\s*\{[^}]*width:\s*fit-content/s,
    );
  });

  it("keeps the Corp HQ composite shrinkable and exposes the two-row hand layout", () => {
    expect(globalsCss).toMatch(
      /\.serverBody\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/s,
    );
    expect(globalsCss).toMatch(
      /\.corpHqServer \.serverLayout,\s*\.corpHqServer \.serverBody\s*\{[^}]*width:\s*fit-content/s,
    );
    expect(globalsCss).toMatch(
      /\.corpHqComposite\s*\{[^}]*flex-wrap:\s*wrap[^}]*max-width:\s*100%/s,
    );
    expect(globalsCss).toMatch(
      /\.corpHqHandPanel\s*\{[^}]*flex:\s*1 1 var\(--corp-hq-hand-min-width\)[^}]*max-width:\s*min\(100%, var\(--corp-hq-hand-width\)\)/s,
    );
    expect(globalsCss).toMatch(
      /\.fixedZoneCards\.handCardsRowWrapped\s*\{[^}]*display:\s*grid[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/s,
    );
    expect(globalsCss).toMatch(
      /\.fixedZoneCards\.corpHqHandCards\.handCardsRowWrapped\s*\{[^}]*width:\s*100%/s,
    );
  });
});
