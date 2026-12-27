import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it } from "vitest";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { PublicGamesPanel } from "./PublicGamesPanel";
import { ContinueGames } from "./ContinueGames";
import { RecentGamesPanel } from "../recent/RecentGamesPanel";

function visibleText(node: DefaultTreeAdapterTypes.Node): string {
  return "value" in node ? node.value : "childNodes" in node ? node.childNodes.map(visibleText).join(" ") : "";
}

describe.each([{ locale: "de", messages: de }, { locale: "en", messages: en }, { locale: "fr", messages: fr }] as const)("game list failures in $locale", ({ locale, messages }) => {
  function publicPanel(error: string, matches: Parameters<typeof PublicGamesPanel>[0]["matches"] = []) {
    return renderToStaticMarkup(createElement(IntlProvider, {
      locale, messages, timeZone: "UTC", children: createElement(PublicGamesPanel, {
        settings: { kind: "all", filter: "all", collapsedStatuses: [] }, onSettings() {},
        matches, loading: false, error, updatedAt: "2026-12-25T18:00:00Z",
        canJoinOpen: true, rejoinableMatchIds: matches.map(m => m.matchId), rejoiningMatchId: null,
        onRefresh() {}, onJoinOpen() {}, onRejoin() {},
      }),
    }));
  }
  it("shows the failed request without asserting an empty list or a successful update", () => {
    const markup = publicPanel(messages.Notices.publicGamesLoadFailed);
    expect(visibleText(parseFragment(markup))).toContain(messages.Notices.publicGamesLoadFailed);
    expect(markup).not.toContain("publicGamesEmpty");
    expect(markup).not.toContain("publicGamesTimestamp");
    const successful = publicPanel("");
    expect(successful).toContain(messages.Games.public.empty.all);
    expect(successful).toContain("publicGamesTimestamp");
  });
  it("keeps an unavailable public match visible without an open/rejoin link", () => {
    const markup = publicPanel("", [{
      matchId: "unavailable-fixture", matchMode: "human_vs_human", status: "active",
      matchFormat: "single_game", cardPool: "originalset",
      participantNames: { runner: "Ada", corp: "Grace" },
      createdAt: "2026-12-25T12:00:00Z", updatedAt: "2026-12-25T12:00:00Z",
      recoveryError: "stored_match_unavailable",
    }]);
    expect(visibleText(parseFragment(markup))).toContain(messages.Games.public.recoveryUnavailable);
    expect(markup).toContain("unavailable-fixture");
    expect(markup).not.toContain("href=");
  });
  it("retains the owned saved match with an explicit error and disabled resume", () => {
    const markup = renderToStaticMarkup(createElement(IntlProvider, {
      locale, messages, timeZone: "UTC", children: createElement(ContinueGames, {
        matches: [{ matchId: "saved-unavailable", matchMode: "human_vs_human", status: "active", isPublic: false,
          participantNames: { runner: "Ada", corp: "Grace" }, updatedAt: "2026-12-25T12:00:00Z",
          recoveryError: "stored_match_unavailable" }], pending: null, loading: false, onResume() {},
      }),
    }));
    expect(markup).toContain('role="status"');
    expect(visibleText(parseFragment(markup))).toContain(messages.Games.public.recoveryUnavailable);
    expect(markup).toContain("Ada");
    expect(markup).toContain('disabled=""');
  });
  it("does not claim there are no completed results when their request failed", () => {
    const markup = renderToStaticMarkup(createElement(IntlProvider, {
      locale, messages, timeZone: "UTC", children: createElement(RecentGamesPanel, {
        accountMode: true, results: [], loading: false,
        error: messages.Notices.recentGameResultsLoadFailed,
        updatedAt: "2026-12-25T18:00:00Z", onRefresh() {},
      }),
    }));
    expect(visibleText(parseFragment(markup))).toContain(messages.Notices.recentGameResultsLoadFailed);
    expect(markup).not.toContain("recentGamesEmpty");
    expect(markup).not.toContain("recentGamesTimestamp");
  });
});
