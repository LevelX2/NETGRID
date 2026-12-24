import type {
  DeckPerformanceProfile,
  MatchDeckPerformanceResponse,
} from "@netgrid/shared";
import { renderToStaticMarkup } from "react-dom/server";
import { IntlProvider } from "use-intl/react";
import { describe, expect, it, vi } from "vitest";

import de from "../../messages/de.json";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { PerformanceBars } from "../decks/PerformanceBars";
import { MatchDeckPerformanceReadings } from "./MatchDeckPerformanceDialog";
import { fetchMatchDeckPerformance } from "./match-deck-performance-client";

const current = {
  economy: null,
  throughput: 1.34,
  tempo: null,
  flow: 81,
  effectiveness: 5.2,
};
const historical: DeckPerformanceProfile = {
  controller: "human",
  games: 4,
  opponents: 2,
  economy: 1.1,
  throughput: 0.93,
  tempo: 4.5,
  flow: 68,
  effectiveness: 4.7,
  missingEconomy: 1,
  missingFlow: 0,
  neverStarted: 1,
};
const catalogs = { de, en, fr };

function render(
  data: MatchDeckPerformanceResponse,
  locale: keyof typeof catalogs = "de",
) {
  return renderToStaticMarkup(
    <IntlProvider
      locale={locale}
      timeZone="UTC"
      messages={catalogs[locale]}
      onError={(error) => {
        throw error;
      }}
    >
      <MatchDeckPerformanceReadings data={data} />
    </IntlProvider>,
  );
}

describe("end-of-game deck performance readings", () => {
  it("starts at the actual controller's comparison average and shows evidence coverage", () => {
    const html = render({
      controller: "human",
      measurement: "ready",
      current,
      profiles: [{ ...historical, controller: "ai", flow: 44 }, historical],
    });
    expect(html).toContain("aria-label=\"Durchschnitt · 68 %\"");
    expect(html).toContain("4 Partien");
    expect(html).toContain("2 Gegnerdecks");
    expect(html).toContain("3 von 4");
    expect(html).toContain("1 ohne Start");
    expect(html).toContain("Noch geringe Datenbasis");
    expect(html).toContain("68 %");
    expect(html).not.toContain("81 %");
    expect(html).not.toContain("44 %");
  });

  it("pairs the average above the game, keeping exact changes in collapsed details", () => {
    const html = renderToStaticMarkup(
      <IntlProvider locale="de" timeZone="UTC" messages={de}>
        <PerformanceBars
          profile={historical}
          current={{ ...current, economy: 0, tempo: 3 }}
          compare
        />
      </IntlProvider>,
    );
    const rows = html.split('<details class="resultBarRow">').slice(1);
    expect(rows).toHaveLength(5);
    for (const row of rows) {
      const summary = row.split("</summary>")[0]!;
      expect(summary.match(/class="resultBarTrack"/g)).toHaveLength(2);
      expect(summary).toMatch(/resultBarHistory.*resultBarGame/);
    }
    expect(rows[0]).toContain("resultBarZero");
    expect(rows[2]).toContain("1,5 Züge früher");
    expect(rows[3]).toContain("+13 Prozentpunkte");
  });

  it("distinguishes a missing start from a zero reading", () => {
    const html = render({
      controller: "human",
      measurement: "ready",
      current: { ...current, flow: 0 },
      profiles: [],
    });
    expect(html).toContain("Kein Start");
    expect(html).toContain("Kein bestimmbarer Wirtschaftswert");
    expect(html).toContain('aria-label="Diese Partie · 0 %"');
  });

  it("suppresses negative zero in the average view", () => {
    const html = render({
      controller: "human",
      measurement: "ready",
      current,
      profiles: [{ ...historical, economy: -0.001 }],
    });
    expect(html).toContain("0,00");
    expect(html).not.toContain("-0,00");
  });

  it("shows actual readings without history and explains missing single values", () => {
    const html = render({
      controller: "human",
      measurement: "ready",
      current,
      profiles: [],
    });
    expect(html).toContain("Es gibt noch keine Vergleichspartien.");
    expect(html).toContain("81 %");
    expect(html).toContain("Kein Start");
    expect(html).toContain("Kein bestimmbarer Wirtschaftswert");
    expect(html).not.toContain(">Differenz<");
  });

  it("explains an unrated effectiveness without implying the deck took no turns", () => {
    const html = render({
      controller: "human",
      measurement: "ready",
      current: { ...current, effectiveness: null },
      profiles: [],
    });
    expect(html).toContain(
      "Keine Wertung bei vorzeitigem Ende oder ohne eigenen Zug",
    );
    expect(html).not.toContain("Keine begonnenen eigenen Züge");
  });

  it("distinguishes a missing measurement from missing history", () => {
    const html = render({
      controller: "human",
      measurement: "missing",
      current: null,
      profiles: [historical],
    });
    expect(html).toContain("noch nicht gespeichert");
    expect(html).not.toContain("keine Vergleichspartien");
    expect(html).toContain("68 %");
  });

  it.each([
    ["de", "Diese Partie: Mensch"],
    ["en", "This game: Human"],
    ["fr", "Cette partie : Humain"],
  ] as const)("uses the %s locale in a first-game result", (locale, title) => {
    expect(
      render(
        { controller: "human", measurement: "ready", current, profiles: [] },
        locale,
      ),
    ).toContain(title);
  });
});

describe("end-of-game deck performance transport", () => {
  it("authorizes with the seat, not the selected deck side, and does not cache requests", async () => {
    const abort = new AbortController();
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({
        controller: "ai",
        measurement: "missing",
        current: null,
        profiles: [],
      }),
    );
    await expect(
      fetchMatchDeckPerformance(
        {
          matchId: "match A/#1",
          side: "runner",
          sessionToken: "fixture-token",
        },
        "corp",
        abort.signal,
        fetcher,
      ),
    ).resolves.toMatchObject({ measurement: "missing" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const [url, options] = fetcher.mock.calls[0]!;
    const request = new URL(String(url));
    expect(request.pathname).toBe("/api/matches/match%20A%2F%231/deck-performance");
    expect(request.searchParams.get("deckSide")).toBe("corp");
    expect(request.searchParams.get("side")).toBe("runner");
    expect(new Headers(options?.headers).get("authorization")).toBe("Bearer fixture-token");
    expect(options?.signal).toBe(abort.signal);
    expect(options?.cache).toBe("no-store");
  });

  it("does not convert a request failure into a missing measurement", async () => {
    await expect(
      fetchMatchDeckPerformance(
        { matchId: "match A", side: "runner", sessionToken: "fixture-token" },
        "runner",
        new AbortController().signal,
        vi
          .fn<typeof fetch>()
          .mockResolvedValue(new Response(null, { status: 503 })),
      ),
    ).rejects.toThrow("match_deck_performance_request_failed");
  });
});
