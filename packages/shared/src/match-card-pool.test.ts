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
  matchCardPoolFromSelection,
  matchCardPoolIncludes,
  isApiMatchCardPool,
  matchCardPoolSetIds,
} from "./match-card-pool";

import { SELECTABLE_CARD_SETS } from "./card-sets";
import { GENERATED_CARD_SET_METADATA } from "./generated/card-set-metadata";

describe("registry-derived card pools", () => {
  it("roundtrips every nonempty selection independently of the Original Set", () => {
    const selectable = GENERATED_CARD_SET_METADATA.filter(
      (set) => set.cardPoolRole !== "internal",
    );
    const ids = selectable.map((set) => set.setId);
    expect(SELECTABLE_CARD_SETS.map((set) => set.setId).sort()).toEqual(
      [...ids].sort(),
    );
    for (let mask = 1; mask < 2 ** ids.length; mask++) {
      const selected = ids.filter((_, index) => mask & (1 << index));
      const expectedOrder = [
        ...(selected.includes("originalset-v1") ? ["originalset-v1"] : []),
        ...selected.filter((id) => id !== "originalset-v1").sort(),
      ];
      const pool = matchCardPoolFromSelection(
        Object.fromEntries(
          [...ids].reverse().map((id) => [id, selected.includes(id)]),
        ),
      );
      expect(isApiMatchCardPool(pool)).toBe(true);
      expect(pool).toBe(
        expectedOrder
          .map((id) => (id === "originalset-v1" ? "originalset" : id))
          .join("_"),
      );
      expect(matchCardPoolSetIds(pool)).toEqual(expectedOrder);
      for (const set of GENERATED_CARD_SET_METADATA)
        expect(matchCardPoolIncludes(pool, set.setId)).toBe(
          expectedOrder.includes(set.setId),
        );
      for (const locale of ["de", "en", "fr"] as const) {
        expect(matchCardPoolDisplayName(pool, locale)).toBe(
          expectedOrder
            .map(
              (id) =>
                selectable.find((set) => set.setId === id)!.displayNames[
                  locale
                ],
            )
            .join(" + "),
        );
      }
    }
  });

  it("does not add the base to extension-only pools", () => {
    const pool = matchCardPoolFromSelection({
      "originalset-v1": false,
      classic: true,
      proteus: false,
      "maintenance-window": true,
    });
    expect(pool).toBe("classic_maintenance-window");
    expect(matchCardPoolSetIds(pool)).toEqual([
      "classic",
      "maintenance-window",
    ]);
    expect(matchCardPoolDisplayName(pool, "de")).toBe(
      "Classic + Wartungsfenster",
    );
    expect(matchCardPoolIncludes(pool, "originalset-v1")).toBe(false);
    expect(matchCardPoolFromSelection({ "originalset-v1": true })).toBe(
      "originalset",
    );
  });

  it("accepts a newly discovered hyphenated set without a new parser branch", () => {
    const pool = matchCardPoolFromSelection({
      "future-set": true,
      classic: true,
    });
    expect(pool).toBe("classic_future-set");
    expect(isApiMatchCardPool(pool)).toBe(true);
    expect(matchCardPoolDisplayName(pool, "fr")).toBe("Classic + Nouveau set");
  });

  it.each([
    undefined,
    null,
    "",
    "all",
    "unknown",
    "system",
    "testset",
    "originalset-v1",
    "originalset_unknown",
    "originalset_classic_classic",
    "originalset_proteus_classic",
    "originalset_system",
    "originalset_maintenance_window",
    "originalset_",
    "classic_originalset",
    "classic_classic",
    "proteus_classic",
    "classic_",
    "_proteus",
  ])("rejects an invalid or noncanonical pool %j", (pool) => {
    expect(isApiMatchCardPool(pool)).toBe(false);
  });

  it("rejects an invalid pool before splitting it into nonexistent set IDs", () => {
    expect(() =>
      matchCardPoolSetIds("originalset_classic_proteus_maintenance_window"),
    ).toThrow(
      "match_card_pool_invalid:originalset_classic_proteus_maintenance_window",
    );
  });

  it.each([
    {},
    { "originalset-v1": false },
    { unknown: true },
    { system: true },
    { originalset: true },
  ])(
    "rejects an empty or unknown selection at its producer: %j",
    (selection) => {
      expect(() => matchCardPoolFromSelection(selection)).toThrow(
        "match_card_pool_invalid",
      );
    },
  );
});
