import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";
import { createElement, type ComponentProps } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { ActiveMatchTopbar } from "../app-shell/ActiveMatchTopbar";
import { markupElementTexts } from "../../test-utils/markup";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";

const pageSource = readFileSync(
  new URL("../../app/page.tsx", import.meta.url),
  "utf8",
);
const messages = { de, en, fr };
function renderTopbar(locale: keyof typeof messages, canOpenDeckGuide: boolean, activeMatchIsGame = true) {
  const props: ComponentProps<typeof ActiveMatchTopbar> = {
    reportOptions: {}, hidden: false, topbarRef: null, accountActive: false,
    appName: "NETGRID", appStatusLabel: "test",
    appIconSrc: "/icon", appWordmarkSrc: "/wordmark", statusText: "test",
    connection: "online", workspace: "game", activeMatchIsGame,
    undoPanelOpen: false, pendingUndo: undefined, canReconnect: false,
    matchDetailsOpen: false, canStartNextSeriesGame: false, seriesTransitioning: false,
    canReturnToStart: false, canForfeit: false, canCancelSimulation: false,
    canAbortWithoutRating: false, onRequestAbortMatch: vi.fn(),
    rightRailCollapsed: false, chronicleWidth: "wide", rightRailToggleDisabled: false,
    canOpenDeckGuide, onWorkspace: vi.fn(), onToggleUndoPanel: vi.fn(), onReconnect: vi.fn(),
    onToggleMatchDetails: vi.fn(), onStartNextSeriesGame: vi.fn(), onLeaveMatch: vi.fn(),
    onRequestForfeitMatch: vi.fn(), onRequestCancelSimulation: vi.fn(),
    onToggleRightRail: vi.fn(), onOpenDeckGuide: vi.fn(),
  };
  return renderToStaticMarkup(createElement(IntlProvider, {
    locale, messages: messages[locale], timeZone: "UTC",
    children: createElement(ActiveMatchTopbar, props),
  }));
}

it.each(["de", "en", "fr"] as const)(
  "offers a single update history link during play in %s",
  (locale) => {
    const links = markupElementTexts(renderTopbar(locale, false), "a", {
      name: "href",
      value: "https://github.com/LevelX2/NETGRID/wiki/Update-History",
    });
    expect(links).toEqual([
      expect.stringContaining(messages[locale].Settings.whatsNew),
    ]);
  },
);

describe("active match deck guide UI", () => {
  it("shows a localized book action only when the own guide resolves", () => {
    for (const locale of ["de", "en", "fr"] as const) {
      const label = messages[locale].AppShell.topbar.openDeckGuide;
      const button = (markup: string) => [...markup.matchAll(/<button\b[^>]*>/g)]
        .filter(([tag]) => tag.includes('aria-label="' + label + '"'));
      expect(button(renderTopbar(locale, true))).toHaveLength(1);
      expect(button(renderTopbar(locale, false))).toHaveLength(0);
      expect(button(renderTopbar(locale, true, false))).toHaveLength(0);
    }
    expect(pageSource).toContain("activeView?.ownDeckGuideRef");
    expect(pageSource).toContain(
      'activeStandardDeck?.guideStatus === "available"',
    );
    expect(pageSource).toContain(
      "canOpenDeckGuide={Boolean(activeStandardDeckGuide)}",
    );
  });

  it("reuses the existing dialog without changing match or timer state", () => {
    expect(pageSource).toContain("<StandardDeckGuideDialog");
    expect(pageSource).toContain(
      "onOpenDeckGuide={() => setMatchDeckGuideOpen(true)}",
    );
    expect(pageSource).toContain(
      "onDismiss={() => setMatchDeckGuideOpen(false)}",
    );
    expect(pageSource).not.toContain("pauseMatchForDeckGuide");
  });
});
