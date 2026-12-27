import { readStylesheet } from "../../test-utils/read-stylesheet";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import de from "../../messages/de.json";
import { PublicGamesPanel } from "./PublicGamesPanel";
import type { PublicMatchEntry } from "../../lib/client-api";

const matchId = "synthetic-public-0123456789-abcdefghijk";
const active: PublicMatchEntry = {
  matchId, status: "active", matchMode: "human_vs_human", matchFormat: "single_game",
  cardPool: "originalset", createdAt: "2026-07-18T10:00:00Z", updatedAt: "2026-07-18T10:00:00Z",
  participantNames: { runner: "Ada", corp: "Grace" },
};
function elements(node: DefaultTreeAdapterTypes.Node): DefaultTreeAdapterTypes.Element[] {
  return [
    ...("tagName" in node ? [node] : []),
    ...("childNodes" in node ? node.childNodes.flatMap(elements) : []),
  ];
}
function visibleText(node: DefaultTreeAdapterTypes.Node): string {
  return "value" in node ? node.value : "childNodes" in node ? node.childNodes.map(visibleText).join(" ") : "";
}
function render(entry = active) {
  return parseFragment(renderToStaticMarkup(createElement(IntlProvider, {
    messages: de, locale: "de", timeZone: "UTC", children: createElement(PublicGamesPanel, {
      settings: { kind: "all", filter: "all", collapsedStatuses: [] }, onSettings: () => {}, matches: [entry],
      loading: false, error: "", updatedAt: null, canJoinOpen: true,
      rejoinableMatchIds: [], rejoiningMatchId: null, onRefresh: () => {}, onJoinOpen: () => {}, onRejoin: () => {},
    }),
  })));
}
const globalStyles = readStylesheet(
  new URL("../../app/globals.css", import.meta.url),
);

describe("public games match ID contract", () => {
  it("renders the complete match ID instead of shortening it", () => {
    const parsed = render();
    expect(visibleText(parsed)).toContain(matchId);
    const spectate = elements(parsed).find((node) => node.tagName === "a" &&
      node.attrs.some((attr) => attr.name === "aria-label" && attr.value === de.Games.public.action.active));
    const url = new URL(spectate!.attrs.find((attr) => attr.name === "href")!.value, "https://synthetic.invalid");
    expect(url.pathname).toBe("/spectate");
    expect(url.searchParams.get("matchId")).toBe(matchId);
  });

  it("wraps long match IDs without hiding characters", () => {
    const value = globalStyles.match(/\.publicGameDetails code\s*\{([^}]*)\}/s)?.[1];
    expect(value).toMatch(/min-width:\s*0;/);
    expect(value).toMatch(/max-width:\s*100%;/);
    expect(value).toMatch(/overflow-wrap:\s*anywhere;/);
  });
});
