import { describe, expect, it } from "vitest";
import { readStylesheet } from "../../test-utils/read-stylesheet";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { PublicGamesPanel } from "./PublicGamesPanel";
import type { PublicMatchEntry } from "../../lib/client-api";
import type { AppLocale } from "../../i18n/locale";
import type { PublicGamesSettings } from "./public-games-model";

const matchId = "synthetic-finished-0123456789";
const matchDefaults = {
  matchMode: "human_vs_human",
  matchFormat: "single_game", cardPool: "originalset",
  createdAt: "2026-07-18T10:00:00Z", updatedAt: "2026-07-18T10:00:00Z",
} as const;
const finished: PublicMatchEntry = {
  ...matchDefaults, matchId, replayAccess: "download", status: "finished",
  participantNames: { runner: "Ada", corp: "Grace" },
  result: {
    schemaVersion: "netgrid-match-result-v1", matchId, matchStatus: "finished",
    matchMode: "human_vs_human", matchFormat: "single_game",
    startedAt: "2026-07-18T10:00:00Z", finishedAt: "2026-07-18T10:00:00Z",
    winner: "corp", winnerSide: "corp", reason: "agenda_points",
    runner: { displayName: "Ada", agendaPoints: 2, matchPoints: 2 },
    corp: { displayName: "Grace", agendaPoints: 7, matchPoints: 10 },
    actionCount: 12, runCount: 4, finalStateHash: "synthetic",
  },
};
const open: PublicMatchEntry = {
  ...matchDefaults, matchId: "open", status: "open", deckMode: "constructed",
  participantNames: { corp: "Host" },
  hostDisplayName: "Host", hostSide: "corp", availableSide: "runner",
  lobbyOptions: { access: "pin", tags: ["leisurely", "beginner"] },
  lobbyRules: { rulesFormatId: "revised_constructed", playerClock: { mode: "none" },
    traceRulesProfile: "classic_blind", agendaPointsToWin: 7, preselectedDecks: false },
};
const active: PublicMatchEntry = {
  ...matchDefaults, status: "active", matchId: "active",
  participantNames: { runner: "Ada", corp: "Grace" },
};
type Node = DefaultTreeAdapterTypes.Node;
type Element = DefaultTreeAdapterTypes.Element;
function elements(node: Node): Element[] {
  return [
    ...("tagName" in node ? [node] : []),
    ...("childNodes" in node ? node.childNodes.flatMap(elements) : []),
  ];
}
function attr(node: Element, name: string) {
  return node.attrs.find((attribute) => attribute.name === name)?.value;
}
function hasClass(node: Element, name: string) {
  return attr(node, "class")?.split(/\s+/).includes(name);
}
function text(node: Node): string {
  return "value" in node ? node.value : "childNodes" in node ? node.childNodes.map(text).join(" ") : "";
}
function render(
  matches: PublicMatchEntry[],
  settings: PublicGamesSettings = { kind: "all", filter: "all", collapsedStatuses: ["finished"] },
  rejoinableMatchIds: string[] = [],
  locale: AppLocale = "de",
  messages = de,
) {
  return elements(parseFragment(renderToStaticMarkup(createElement(IntlProvider, {
    messages, locale, timeZone: "UTC", children: createElement(PublicGamesPanel, {
      settings, onSettings: () => {}, matches, loading: false, error: "", updatedAt: "2026-12-30T12:00:00Z", canJoinOpen: true,
      rejoinableMatchIds, rejoiningMatchId: null, onRefresh: () => {}, onCreateGame: () => {}, onJoinOpen: () => {}, onRejoin: () => {},
    }),
  }))));
}
function find(nodes: Element[], name: string): Element {
  const node = nodes.find((element) => hasClass(element, name));
  expect(node, name).toBeDefined();
  return node!;
}
function links(nodes: Element[]) {
  return nodes.flatMap(node => attr(node, "href") ? [attr(node, "href")!] : []);
}

describe("grouped public games list", () => {
  it("omits empty groups and keeps a filtered list visible even if collapsed in All", () => {
    const all = render([active]);
    expect(all.filter(node => hasClass(node, "publicGamesGroupToggle"))).toHaveLength(1);
    expect(text(find(all, "publicGamesCreate"))).toContain(de.Games.public.createGame);
    const filtered = render([active], {
      kind: "all", filter: "active", collapsedStatuses: ["active"],
    });
    expect(filtered.some(node => hasClass(node, "publicGamesGroupToggle"))).toBe(false);
    expect(attr(find(filtered, "publicGamesList"), "hidden")).toBeUndefined();
    expect(filtered.some(node => hasClass(node, "publicGamesCreate"))).toBe(false);
    expect(render([open]).some(node => hasClass(node, "publicGamesCreate"))).toBe(false);
  });

  it("groups open, active and completed matches in order and keeps counts under participant filtering", () => {
    const nodes = render([finished, active, open, {...active, matchId: "ai", matchMode: "ai_vs_ai"}],
      { kind: "human_vs_human", filter: "all", collapsedStatuses: ["finished"] });
    const groups = nodes.filter(node => hasClass(node, "publicGamesGroupToggle"));
    expect(groups.map(node => attr(node, "data-testid"))).toEqual([
      "public-games-group-open", "public-games-group-active", "public-games-group-finished",
    ]);
    expect(groups.map(node => attr(node, "aria-expanded"))).toEqual(["true", "true", "false"]);
    expect(groups.map(node => text(find(elements(node), "publicGamesCount")))).toEqual(["1", "1", "1"]);
    const control = groups[2];
    if (!control) throw new Error("Missing finished games group");
    const list = nodes.find(node => attr(node, "id") === attr(control, "aria-controls"));
    expect(attr(list!, "hidden")).toBe("");
    expect(text(find(nodes.filter(node => attr(node, "data-testid") === "public-games-filter-all").flatMap(elements), "publicGamesCount"))).toBe("3");
  });

  it("shows meaningful settings and the correct PIN action in the open summary, but no redundant human-vs-human label", () => {
    const nodes = render([open]);
    const row = find(nodes, "publicGameRow");
    expect(text(row)).toContain("Host");
    expect(text(row)).toContain("Runner frei");
    expect(text(row)).toContain("Revised Constructed");
    expect(text(row)).toContain(de.MatchStart.access.leisurely);
    expect(text(row)).toContain(de.MatchStart.access.beginner);
    expect(text(row)).toContain(de.MatchStart.access.joinPin);
    expect(text(row)).not.toContain(de.Games.public.matchMode.human_vs_human);
    const detail = find(nodes, "publicGameDetails");
    expect(attr(detail, "hidden")).toBe("");
    expect(text(detail)).toContain(de.MatchStart.lobby.trace.classic);
  });

  it("puts the winner and match points in the closed result row and leaves agenda points, ID and replay actions in the expandable details", () => {
    const nodes = render([finished], { kind: "all", filter: "finished", collapsedStatuses: [] });
    const row = find(nodes, "publicGameRow");
    expect(text(row)).toContain("Grace");
    expect(text(row)).toContain("2 : 10");
    expect(text(row)).not.toContain("2 : 7");
    expect(text(row)).not.toContain(matchId);
    expect(links(elements(row))).toEqual([]);
    const toggle = find(nodes, "publicGameDetailsToggle");
    const detail = find(nodes, "publicGameDetails");
    expect(attr(toggle, "aria-expanded")).toBe("false");
    expect(attr(toggle, "aria-controls")).toBe(attr(detail, "id"));
    expect(attr(detail, "hidden")).toBe("");
    expect(text(detail)).toContain("2 : 7");
    expect(text(detail)).toContain(matchId);
    expect(links(elements(detail)).some(link => link.includes("/gamebook"))).toBe(true);
  });

  it.each(["private", "view", "download"] as const)("grants only the permitted replay actions (%s)", replayAccess => {
    const targets = links(render([{...finished, replayAccess}]));
    const actions = targets.map(url => new URL(url, "https://synthetic.invalid").pathname);
    expect(actions).toEqual(replayAccess === "private" ? [] : replayAccess === "view" ?
      ["/replays"] : ["/replays", "/api/replays/" + matchId + "/gamebook"]);
  });

  it("offers rejoining for a player's own game and spectating only to other viewers", () => {
    const own = render([active], undefined, [active.matchId]);
    expect(own.some(node => node.tagName === "button" && attr(node, "aria-label") === de.Games.public.rejoin)).toBe(true);
    expect(links(own)).not.toContain("/spectate?matchId=active");
    const other = render([active]);
    expect(links(other)).toContain("/spectate?matchId=active");
    expect(links(render([{...active, spectatorsAllowed: false}]))).not.toContain("/spectate?matchId=active");
  });

  it.each([{locale: "de", messages: de}, {locale: "en", messages: en}, {locale: "fr", messages: fr}] as const)(
    "localizes the groups and details control in $locale", ({ locale, messages }) => {
      const nodes = render([open, active, finished], undefined, [], locale, messages);
      expect(text(find(nodes, "publicGamesGroupToggle"))).toContain(messages.Games.public.group.open);
      expect(attr(find(nodes, "publicGameDetailsToggle"), "aria-label")).toBe(messages.Games.public.details);
    },
  );
});


it.each([{locale: "de", messages: de}, {locale: "en", messages: en}, {locale: "fr", messages: fr}] as const)("shows the proven or explicitly unknown origin in the compact public result and expandable details ($locale)", ({locale, messages}) => {
  for (const known of [true, false]) {
    const entry: PublicMatchEntry = { ...finished, ...(known ? { deckMode: "constructed" } : {}) };
    const nodes = render([entry], { kind: "all", filter: "finished", collapsedStatuses: [] }, [], locale, messages);
    const row = find(nodes, "publicGameRow");
    const title = find(elements(row), "publicGameTitle");
    const badge = find(elements(title), "gameDeckModeBadge");
    const mode = known ? "constructed" : "unknown";
    if (known) expect(messages.Games.deckMode.constructed).toBe(messages.Sealed.constructed);
    const label = messages.Games.deckMode.label.replace("{mode}", messages.Games.deckMode[mode]);
    expect(attr(badge, "role")).toBe("img");
    expect(attr(badge, "aria-label")).toBe(label);
    expect(attr(badge, "title")).toBe(label);
    expect(attr(badge, "data-deck-mode")).toBe(mode);
    expect(elements(badge).some(node => node.tagName === "svg" && attr(node, "aria-hidden") === "true")).toBe(true);
    expect(text(find(elements(row), "publicGameScore"))).toContain("2 : 10");
    expect(text(find(elements(row), "publicGameDate")).trim()).not.toBe("");
    const detail = find(nodes, "publicGameDetails");
    expect(attr(detail, "hidden")).toBe("");
    expect(attr(find(nodes, "publicGameDetailsToggle"), "aria-controls")).toBe(attr(detail, "id"));
    expect(text(find(elements(detail), "gameDeckModeDetails"))).toContain(label);
    expect(text(detail)).toContain(messages.Games.public.matchFormat.single_game);
  }
});

it("keeps compact desktop results and exposes their date in a narrow row without replacing actions", () => {
  const styles = readStylesheet(new URL("../../app/globals.css", import.meta.url));
  expect(styles).toMatch(/\.publicGameCard\.finished \.publicGameRow\s*\{[^}]*min-height:\s*32px/);
  expect(styles).toMatch(/\.gameDeckModeBadge\s*\{[^}]*flex:\s*0 0 auto/);
  expect(styles).toMatch(/\.publicGameCard:not\(\.open\) \.publicGameDate\s*\{[^}]*display:\s*block;[^}]*grid-row:\s*2/);
  expect(styles).toMatch(/\.publicGameCard:not\(\.open\) \.publicGameDetailsToggle\s*\{[^}]*grid-column:\s*3;[^}]*grid-row:\s*1/);
  expect(styles).not.toMatch(/\.publicGameDate\s*\{\s*display:\s*none/);
});
