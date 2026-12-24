import { describe, expect, it } from "vitest";
import { catalogCardsForDisplay } from "./catalog-display-cards";
import type { CatalogCardSummary } from "./catalog-types";
import {
  matchesCardTextSearch,
  resolveCardDisplayText,
} from "../cards/card-display-text";

const cards: CatalogCardSummary[] = [
  {
    catalogCardId: 650,
    title: "Hot-Plug Bay",
    side: "runner",
    type: "hardware",
    subtypes: [],
    faction: "neutral",
    setId: "maintenance-window",
    statuses: {} as CatalogCardSummary["statuses"],
    blockReasons: [],
  },
  {
    catalogCardId: 657,
    title: "Reserve Substation",
    side: "corp",
    type: "asset",
    subtypes: [],
    faction: "neutral",
    setId: "maintenance-window",
    statuses: {} as CatalogCardSummary["statuses"],
    blockReasons: [],
  },
];
const presentations = {
  650: {
    title: "Hot-Plug Bay",
    localizations: {
      de: {
        title: "Wechselschacht",
        rulesText: "Deine maximale Handgröße ist um 1 erhöht.",
      },
    },
  },
  657: { title: "Reserve Substation" },
};
const base = {
  cards,
  searchResultIds: new Set<number>(),
  search: "",
  side: "all" as const,
  language: "de" as const,
  presentations,
};

describe("localized catalog search", () => {
  it("finds displayed German titles and rules absent from the English API results", () => {
    for (const search of [
      "WECHSELSCHACHT",
      "HANDGROSSE erhoht",
      "Wechselschacht Handgröße",
    ])
      expect(
        catalogCardsForDisplay({ ...base, search }).map(
          (card) => card.catalogCardId,
        ),
      ).toEqual([650]);
  });
  it("keeps English full-text API results and side filters", () => {
    const params = {
      ...base,
      search: "maximum hand size",
      searchResultIds: new Set([650]),
    };
    expect(
      catalogCardsForDisplay(params).map((card) => card.catalogCardId),
    ).toEqual([650]);
    expect(catalogCardsForDisplay({ ...params, side: "corp" })).toEqual([]);
  });
  it("sorts compact rows by their localized titles before the presentation index arrives", () => {
    const rows = [
      { ...cards[0]!, title: "First", localizedTitles: { de: "Zentrum" } },
      {
        ...cards[0]!,
        catalogCardId: 651,
        title: "Later",
        localizedTitles: { de: "Anlage" },
      },
    ];
    expect(
      catalogCardsForDisplay({ ...base, cards: rows, presentations: {} }).map(
        (card) => card.catalogCardId,
      ),
    ).toEqual([651, 650]);
  });

  it("also searches display titles provided by the image manifest", () => {
    expect(
      catalogCardsForDisplay({
        ...base,
        presentations: {},
        search: "Wechselschacht",
      }).map((card) => card.catalogCardId),
    ).toEqual([650]);
  });
  it("sorts equal card groups by their displayed titles without changing source records", () => {
    const rows = cards.map((card) => ({
      ...card,
      side: "runner" as const,
      type: "hardware",
    }));
    const translated = {
      ...presentations,
      657: {
        title: "Reserve Substation",
        localizations: { de: { title: "Zentrale", rulesText: "" } },
      },
    };
    expect(
      catalogCardsForDisplay({
        ...base,
        cards: rows,
        language: "en",
        presentations: translated,
      }).map((card) => card.catalogCardId),
    ).toEqual([650, 657]);
    expect(
      catalogCardsForDisplay({
        ...base,
        cards: rows,
        presentations: translated,
      }).map((card) => card.catalogCardId),
    ).toEqual([650, 657]);
    translated[657].localizations.de.title = "Anlage";
    expect(
      catalogCardsForDisplay({
        ...base,
        cards: rows,
        presentations: translated,
      }).map((card) => card.catalogCardId),
    ).toEqual([657, 650]);
    expect(cards[0]?.title).toBe("Hot-Plug Bay");
  });
  it("uses English for missing translations and never resolves an unknown identity", () => {
    // Keep the missing-translation case independent of new published cards.
    const id = 999999;
    const source = { title: "Example", rulesText: "English rules" };
    expect(
      resolveCardDisplayText(id, source.title, source.rulesText, "fr", {
        [id]: source,
      }),
    ).toMatchObject(source);
    const french = { title: "Exemple", rulesText: "Règles françaises" };
    expect(
      resolveCardDisplayText(id, source.title, source.rulesText, "fr", {
        [id]: { ...source, localizations: { fr: french } },
      }),
    ).toMatchObject(french);
    expect(
      resolveCardDisplayText(undefined, "", "", "de", presentations),
    ).toMatchObject({ title: "", rulesText: "" });
    expect(
      matchesCardTextSearch("Handgröße erhöht", "Handgröße ist erhöht"),
    ).toBe(true);
  });
});
