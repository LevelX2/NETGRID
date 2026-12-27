import { readStylesheet } from "../../test-utils/read-stylesheet";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import de from "../../messages/de.json";
import { PublicGamesPanel } from "./PublicGamesPanel";
import type { PublicMatchEntry } from "../../lib/client-api";

const matchId = "synthetic-finished-0123456789";
const finished: PublicMatchEntry = {
  matchId, replayAccess: "download", status: "finished", matchMode: "human_vs_human", matchFormat: "single_game",
  cardPool: "originalset", createdAt: "2026-07-18T10:00:00Z", updatedAt: "2026-07-18T10:00:00Z",
  participantNames: { runner: "Ada", corp: "Grace" },
};
function elements(node: DefaultTreeAdapterTypes.Node): DefaultTreeAdapterTypes.Element[] {
  return [
    ...("tagName" in node ? [node] : []),
    ...("childNodes" in node ? node.childNodes.flatMap(elements) : []),
  ];
}
function render(viewMode: "compact" | "detailed", entry = finished) {
  return elements(parseFragment(renderToStaticMarkup(createElement(IntlProvider, {
    messages: de, locale: "de", timeZone: "UTC", children: createElement(PublicGamesPanel, {
      settings: { kind: "all", filter: "all", viewMode }, onSettings: () => {}, matches: [entry],
      loading: false, error: "", updatedAt: null, canJoinOpen: true,
      rejoinableMatchIds: [], rejoiningMatchId: null, onRefresh: () => {}, onJoinOpen: () => {}, onRejoin: () => {},
    }),
  }))));
}
const globalStyles = readStylesheet(
  new URL("../../app/globals.css", import.meta.url),
);

describe("public games compact view contract", () => {
  it("keeps compact entries in a fixed single row", () => {
    const nodes = render("compact");
    expect(nodes.some((node) => node.tagName === "article" && node.attrs.some((attr) =>
      attr.name === "class" && attr.value.split(/\s+/).includes("compact"),
    ))).toBe(true);
    const card = globalStyles.match(/\.publicGameCard\.compact\s*\{([^}]*)\}/s)?.[1];
    expect(card).toMatch(/(?:^|;)\s*height:\s*38px;/);
    expect(card).toMatch(/max-height:\s*38px;/);
    expect(card).toMatch(/overflow:\s*hidden;/);
    expect(globalStyles).toMatch(/\.publicGameCard\.compact \.publicGameMain > div\s*\{[^}]*flex-wrap:\s*nowrap;/s);
  });

  it.each(["compact", "detailed"] as const)("limits %s replay links to the granted access", mode => {
    const links = (replayAccess: "private" | "view") => render(mode, {...finished, replayAccess})
      .flatMap(node => node.attrs.filter(attr => attr.name === "href" && attr.value.includes("/replays")).map(attr => attr.value));
    expect(links("private")).toEqual([]);
    expect(links("view")).toEqual(["/replays?matchId=" + matchId]);
  });

  it("uses icon-only compact actions with accessible tooltip text", () => {
    const nodes = render("compact");
    for (const [label, expectedPath] of [
      [de.Games.public.action.finished, "/replays"],
      [de.Games.public.downloadGamebook, "/api/replays/" + matchId + "/gamebook"],
    ] as const) {
      const action = nodes.find((node) => node.tagName === "a" &&
        node.attrs.some((attr) => attr.name === "aria-label" && attr.value === label));
      expect(action?.attrs.find((attr) => attr.name === "title")?.value).toBe(label);
      const url = new URL(action!.attrs.find((attr) => attr.name === "href")!.value, "https://synthetic.invalid");
      expect(url.pathname).toBe(expectedPath);
      if (expectedPath === "/replays") expect(url.searchParams.get("matchId")).toBe(matchId);
    }
    expect(globalStyles).toMatch(/\.publicGameCard\.compact \.publicGameActionLabel[^}]*\{[^}]*display:\s*none;/s);
    const button = globalStyles.match(/\.publicGameCard\.compact \.publicGameFooter \.button\s*\{([^}]*)\}/s)?.[1];
    expect(button).toMatch(/(?:^|;)\s*width:\s*28px;/);
    expect(button).toMatch(/height:\s*28px;/);
  });
});
