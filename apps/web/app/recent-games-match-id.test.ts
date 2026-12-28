import { readStylesheet } from "../test-utils/read-stylesheet";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import type { ApiRecentGameResult, ApiRecentSeriesResult, ApiRecentResultEntry } from "@netgrid/shared";
import de from "../messages/de.json";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import { RecentGamesPanel } from "../features/recent/RecentGamesPanel";

const standaloneId = "synthetic-standalone-match-0123456789";
const seriesGameId = "synthetic-series-game-match-9876543210";
const date = "2026-07-18T10:00:00Z";
const standalone: ApiRecentGameResult = {
  schemaVersion: "netgrid-match-result-v1", matchId: standaloneId,
  matchStatus: "finished", matchMode: "human_vs_human", matchFormat: "single_game",
  startedAt: date, finishedAt: date, winner: "runner", reason: "agenda_points",
  runner: { displayName: "Ada", agendaPoints: 7 }, corp: { displayName: "Grace", agendaPoints: 2 },
  actionCount: 9, runCount: 1, finalStateHash: "synthetic-hash", isPublic: false,
};
const series: ApiRecentSeriesResult = {
  entryType: "series", resultId: "series-result", seriesId: "series-not-match", isPublic: false,
  mode: "two_game_side_swap", status: "finished", matchMode: "human_vs_human",
  matchFormat: "two_game_side_swap", startedAt: date, finishedAt: date, gamesPlayed: 1, gamesPlanned: 2,
  outcome: "player_a", decision: "match_points",
  players: {
    player_a: { displayName: "Ada", matchPoints: 2, agendaPoints: 7, wins: 1 },
    player_b: { displayName: "Grace", matchPoints: 0, agendaPoints: 2, wins: 0 },
  },
  games: [{
    matchId: seriesGameId, isPublic: false, gameNumber: 1, finishedAt: date, winner: "runner",
    reason: "agenda_points", runnerPlayer: "player_a", corpPlayer: "player_b",
    runnerDisplayName: "Ada", corpDisplayName: "Grace", runnerAgendaPoints: 7, corpAgendaPoints: 2,
    runnerMatchPoints: 2, corpMatchPoints: 0, finalStateHash: "synthetic-hash",
  }],
};
function render(results: ApiRecentResultEntry[], locale: "de" | "en" | "fr" = "de") {
  return parseFragment(renderToStaticMarkup(createElement(IntlProvider, {
    messages: {de, en, fr}[locale], locale, timeZone: "UTC", children: createElement(RecentGamesPanel, {
      results, loading: false, error: "", updatedAt: null, accountMode: true, onRefresh: () => {},
    }),
  })));
}
function visibleText(node: DefaultTreeAdapterTypes.Node): string {
  return "value" in node ? node.value : "childNodes" in node ? node.childNodes.map(visibleText).join(" ") : "";
}
function statusText(node: DefaultTreeAdapterTypes.Node): string[] {
  return [
    ...("attrs" in node && node.attrs.some((attr) => attr.name === "role" && attr.value === "status") ? [visibleText(node)] : []),
    ...("childNodes" in node ? node.childNodes.flatMap(statusText) : []),
  ];
}
const globalsCss = readStylesheet(new URL("./globals.css", import.meta.url));

describe("recent game match IDs", () => {
  it.each([
    ["de", "Korp-Bot", "Runner-Bot", "Computer A", "Computer B"],
    ["en", "Corp bot", "Runner bot", "Computer A", "Computer B"],
    ["fr", "Bot de la Corpo", "Bot du Runner", "Ordinateur A", "Ordinateur B"],
  ] as const)("uses actual computer roles and never reclassifies a human name in %s", (locale, corpBot, runnerBot, computerA, computerB) => {
    const namedHuman: ApiRecentGameResult = {
      ...standalone,
      matchMode: "human_runner_vs_corp_ai",
      runner: { ...standalone.runner, displayName: "Runner-KI", identityKind: "account" },
      corp: { ...standalone.corp, displayName: "Korp-KI", identityKind: "ai" },
    };
    const text = visibleText(render([namedHuman], locale));
    expect(text).toContain("Runner-KI");
    expect(text).toContain(corpBot);
    expect(text).not.toContain("Korp-KI");
    expect(text).not.toContain(runnerBot);
    const reverse = { ...namedHuman, matchMode: "human_corp_vs_runner_ai" as const,
      runner: { ...namedHuman.runner, identityKind: "ai" as const },
      corp: { ...namedHuman.corp, identityKind: "account" as const },
    };
    const reverseText = visibleText(render([reverse], locale));
    expect(reverseText).toContain(runnerBot);
    expect(reverseText).toContain("Korp-KI");
    expect(reverseText).not.toContain("Runner-KI");
    const computerSeries: ApiRecentSeriesResult = {
      ...series, matchMode: "ai_vs_ai",
      players: { player_a: { ...series.players.player_a, displayName: "KI A", identityKind: "ai" }, player_b: { ...series.players.player_b, displayName: "KI B", identityKind: "ai" } },
      games: [
        series.games[0]!,
        { ...series.games[0]!, matchId: "swapped", gameNumber: 2, runnerPlayer: "player_b", corpPlayer: "player_a" },
      ],
    };
    const seriesText = visibleText(render([computerSeries], locale));
    expect(seriesText).toContain(computerA);
    expect(seriesText).toContain(computerB);
    expect(seriesText).not.toContain("KI A");
    expect(seriesText).not.toContain("KI B");
    expect(seriesText).toContain(computerA + (locale === "de" ? " als Runner" : locale === "en" ? " as Runner" : " comme Runner"));
  });

  it("renders the complete standalone and series-game match IDs", () => {
    const text = visibleText(render([standalone, series]));
    expect(text).toContain(standaloneId);
    expect(text).toContain(seriesGameId);
  });

  it("keeps long identifiers readable without horizontal overflow", () => {
    const field = globalsCss.match(/\.recentMatchId\s*\{([^}]*)\}/s)?.[1];
    const value = globalsCss.match(/\.recentMatchId code\s*\{([^}]*)\}/s)?.[1];
    expect(field).toMatch(/min-width:\s*0/);
    expect(field).toMatch(/flex-wrap:\s*wrap/);
    expect(value).toMatch(/max-width:\s*100%/);
    expect(value).toMatch(/overflow-wrap:\s*anywhere/);
  });

  it("surfaces missing result data instead of substituting another identifier", () => {
    const missing = render([{ ...standalone, matchId: "" }]);
    expect(statusText(missing).some((text) => text.includes(de.Games.recent.missingMatchId))).toBe(true);
    expect(visibleText(missing)).not.toContain(standaloneId);
  });
});


it.each(["de", "en", "fr"] as const)("shows an explicit mode for private singles, series and unknown entries in %s", (locale) => {
  const messages = { de, en, fr }[locale];
  expect(messages.Games.deckMode.sealed).toBe(messages.Sealed.sealed);
  expect(messages.Games.deckMode.constructed).toBe(messages.Sealed.constructed);
  const doc = render([
    { ...standalone, deckMode: "sealed" },
    { ...series, deckMode: "constructed", games: [{ ...series.games[0]!, deckMode: "constructed" as const }] },
    { ...standalone, matchId: "legacy-unknown", resultId: "legacy-unknown" },
    { entryType: "unrated", resultId: "synthetic-unrated", matchId: "synthetic-unrated", matchMode: "human_vs_human", matchFormat: "single_game", finishedAt: date, reason: "match_aborted", participantNames: { runner: "Ada", corp: "Grace" }, deckMode: "sealed" },
  ], locale);
  type Node = DefaultTreeAdapterTypes.Node;
  type Element = DefaultTreeAdapterTypes.Element;
  const attr = (node: Element, name: string) => node.attrs.find(a => a.name === name)?.value;
  function byClass(node: Node, name: string): Element[] {
    const found = "attrs" in node && attr(node, "class")?.split(/\s+/).includes(name) ? [node] : [];
    return "childNodes" in node ? [...found, ...node.childNodes.flatMap(child => byClass(child, name))] : found;
  }
  const cards = byClass(doc, "recentGameCard");
  const badges = cards.map(card => byClass(card, "gameDeckModeBadge")[0]!);
  expect(badges.map(badge => attr(badge, "data-deck-mode"))).toEqual(["sealed", "constructed", "unknown", "sealed"]);
  const modes = ["sealed", "constructed", "unknown", "sealed"] as const;
  for (let i = 0; i < cards.length; i++) {
    const expected = messages.Games.deckMode.label.replace("{mode}", messages.Games.deckMode[modes[i]!]);
    expect(attr(badges[i]!, "role")).toBe("img");
    expect(attr(badges[i]!, "aria-label")).toBe(expected);
    expect(visibleText(byClass(cards[i]!, "recentGameMeta")[0]!)).toContain(expected);
  }
  expect(visibleText(doc)).toContain(standaloneId);
  expect(visibleText(doc)).toContain(seriesGameId);
  expect(visibleText(doc)).toContain("legacy-unknown");
});
