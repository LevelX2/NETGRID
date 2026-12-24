import { readStylesheet } from "../../test-utils/read-stylesheet";
import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { parseFragment, type DefaultTreeAdapterTypes } from "parse5";
import de from "../../messages/de.json";
import { PublicGamesPanel } from "./PublicGamesPanel";
import type { PublicMatchEntry } from "../../lib/client-api";

const finished: PublicMatchEntry = {
  matchId: "synthetic-winner-0123456789", status: "finished", matchMode: "human_vs_human",
  matchFormat: "single_game", cardPool: "originalset",
  createdAt: "2026-07-18T10:00:00Z", updatedAt: "2026-07-18T10:00:00Z",
  participantNames: { runner: "Alex", corp: "Alex" }, winner: "corp",
};
function elements(node: DefaultTreeAdapterTypes.Node): DefaultTreeAdapterTypes.Element[] {
  return [
    ...("tagName" in node ? [node] : []),
    ...("childNodes" in node ? node.childNodes.flatMap(elements) : []),
  ];
}
function render(entry = finished) {
  return elements(parseFragment(renderToStaticMarkup(createElement(IntlProvider, {
    messages: de, locale: "de", timeZone: "UTC", children: createElement(PublicGamesPanel, {
      settings: { kind: "all", filter: "all", viewMode: "detailed" }, onSettings: () => {}, matches: [entry],
      loading: false, error: "", updatedAt: null, canJoinOpen: true,
      rejoinableMatchIds: [], rejoiningMatchId: null, onRefresh: () => {}, onJoinOpen: () => {}, onRejoin: () => {},
    }),
  }))));
}
const globalStyles = readStylesheet(
  new URL("../../app/globals.css", import.meta.url),
);

describe("public games winner display contract", () => {
  it("renders finished participants separately and names the winner accessibly", () => {
    const nodes = render();
    const label = nodes.flatMap((node) => node.attrs.filter((attr) => attr.name === "aria-label").map((attr) => attr.value))
      .find((value) => value.includes(de.Games.public.side.runner) && value.includes(de.Games.public.side.corp) && value.includes("Alex"));
    expect(label).toBeDefined();
    const segments = label!.split(de.Games.public.versus);
    expect(segments).toHaveLength(2);
    expect(segments[0]).toContain("Alex");
    expect(segments[0]).toContain(de.Games.public.side.runner);
    expect(segments[0]).not.toContain(de.Games.public.winner);
    expect(segments[1]).toContain("Alex");
    expect(segments[1]).toContain(de.Games.public.side.corp);
    expect(segments[1]).toContain(de.Games.public.winner);
  });

  it("keeps a static winner signal while respecting reduced motion", () => {
    // Static styling evidence only: the accessible winner text is checked above.
    const winner = globalStyles.match(/\.publicGameParticipant\.winner\s*\{([^}]*)\}/s)?.[1];
    expect(winner).toMatch(/(?:border-color|background(?:-color)?|box-shadow|outline(?:-color)?):\s*[^;]+;/);
    const reduced = globalStyles.match(/@media \(prefers-reduced-motion: reduce\)[\s\S]*?\.publicGameParticipant\.winner::after\s*\{([^}]*)\}/s)?.[1];
    expect(reduced).toMatch(/display:\s*none;/);
    expect(reduced).toMatch(/animation:\s*none;/);
  });

  it("keeps compact rows height-stable without the winner animation", () => {
    const card = globalStyles.match(/\.publicGameCard\.compact\s*\{([^}]*)\}/s)?.[1];
    expect(card).toMatch(/(?:^|;)\s*height:\s*38px;/);
    expect(card).toMatch(/max-height:\s*38px;/);
    expect(card).toMatch(/overflow:\s*hidden;/);
    const animation = globalStyles.match(/\.publicGameCard\.compact \.publicGameParticipant\.winner::after\s*\{([^}]*)\}/s)?.[1];
    expect(animation).toMatch(/display:\s*none;/);
    expect(animation).toMatch(/animation:\s*none;/);
  });
});
