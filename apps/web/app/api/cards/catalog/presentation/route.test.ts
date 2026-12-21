import { describe, expect, it } from "vitest";
import { GET } from "./route";
import { cardSpec as vault } from "../../../../../../../packages/cards/src/specs/maintenance-window/mw_c19_records-vault.card-spec";

const url = "http://netgrid.local/api/cards/catalog/presentation?view=browse";

describe("catalog browse route", () => {
  it("serves the display fields and localized titles without rule or inspector payloads", async () => {
    const response = GET(new Request(url));
    expect(response.status).toBe(200);
    const { cards, filters } = await response.json();
    expect(
      cards.find(
        (card: { catalogCardId: number }) => card.catalogCardId === 674,
      ),
    ).toMatchObject({
      type: "asset",
      subtypes: vault.engine.characteristics.subtypes,
      unique: true,
      localizedTitles: { de: "Aktentresor" },
    });
    expect(
      cards.every((card: { type: string }) => card.type !== "identity"),
    ).toBe(true);
    expect(
      cards.every(
        (card: object) =>
          !(
            "aiInspectorSummary" in card ||
            "statuses" in card ||
            "blockReasons" in card ||
            "text" in card
          ),
      ),
    ).toBe(true);
    expect(filters.sides).toContain("corp");

    const revalidated = GET(
      new Request(url, {
        headers: { "If-None-Match": response.headers.get("etag")! },
      }),
    );
    expect(response.headers.get("cache-control")).toBe("private, no-cache");
    expect(revalidated.status).toBe(304);
    expect(await revalidated.text()).toBe("");
  });

  it("publishes the Classic French title and finds it using the same card ID", async () => {
    const { cards } = await GET(new Request(url)).json();
    expect(
      cards.find((card: { catalogCardId: number }) => card.catalogCardId === 8),
    ).toMatchObject({
      title: "Theorem Proof",
      localizedTitles: { de: "Theorembeweis", fr: "Démonstration de théorème" },
    });
    const query = encodeURIComponent("Démonstration de théorème");
    const result = await GET(new Request(url + "&q=" + query)).json();
    expect(result.cards).toContainEqual({ catalogCardId: 8 });
  });

  it("returns only canonical full-text match IDs for a search query", async () => {
    const response = GET(new Request(url + "&q=Afreet"));
    const { cards } = await response.json();
    expect(cards).toContainEqual({ catalogCardId: 213 });
    expect(cards.every((card: object) => Object.keys(card).length === 1)).toBe(
      true,
    );
  });
});
