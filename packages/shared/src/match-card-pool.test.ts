import { describe, expect, it, vi } from "vitest";

vi.mock("./generated/card-set-metadata", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("./generated/card-set-metadata")>();
  return {
    GENERATED_CARD_SET_METADATA: [
      ...actual.GENERATED_CARD_SET_METADATA,
      {
        setId: "future-set",
        displayNames: { de: "Neues Set", en: "New Set", fr: "Nouveau set" },
        cardPoolRole: "addon",
        sortOrder: 50,
      },
    ],
  };
});

import {
  matchCardPoolDisplayName,
  matchCardPoolFromAddons,
  matchCardPoolIncludes,
  isApiMatchCardPool,
  matchCardPoolSetIds,
} from "./match-card-pool";

describe("registry-derived card pools", () => {
  it("always contains the base and preserves independent selected set IDs", () => {
    const pool = matchCardPoolFromAddons({
      classic: true,
      proteus: false,
      "maintenance-window": true,
    });
    expect(pool).toBe("originalset_classic_maintenance-window");
    expect(matchCardPoolSetIds(pool)).toEqual([
      "originalset-v1",
      "classic",
      "maintenance-window",
    ]);
    expect(matchCardPoolIncludes(pool, "proteus")).toBe(false);
    expect(matchCardPoolFromAddons({})).toBe("originalset");
  });

  it("accepts a newly discovered hyphenated set without a new pool combination or parser branch", () => {
    const pool = matchCardPoolFromAddons({ "future-set": true, classic: true });
    expect(pool).toBe("originalset_classic_future-set");
    expect(isApiMatchCardPool(pool)).toBe(true);
    expect(matchCardPoolDisplayName(pool, "fr")).toBe(
      "Set original + Classic + Nouveau set",
    );
    expect(matchCardPoolIncludes(pool, "future-set")).toBe(true);
  });

  it.each([
    undefined,
    null,
    "all",
    "originalset_unknown",
    "originalset_classic_classic",
    "originalset_proteus_classic",
    "originalset_system",
    "originalset_maintenance_window",
    "originalset_",
  ])("rejects an invalid or noncanonical pool %j", (pool) => {
    expect(isApiMatchCardPool(pool)).toBe(false);
  });

  it("rejects an old pool before splitting it into nonexistent set IDs", () => {
    expect(() =>
      matchCardPoolSetIds("originalset_classic_proteus_maintenance_window"),
    ).toThrow(
      "match_card_pool_invalid:originalset_classic_proteus_maintenance_window",
    );
  });

  it("rejects an unknown selected set at its producer", () => {
    expect(() => matchCardPoolFromAddons({ unknown: true })).toThrow(
      "match_card_pool_invalid",
    );
  });
});
