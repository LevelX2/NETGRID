import { describe, it, expect } from "vitest";
import { listSealedCardFacts, type SealedCardFact } from "@netgrid/catalog";
import {
  DEFAULT_SEALED_RECIPE,
  SEALED_BOOSTER_PROFILES,
  SEALED_VITAL_PROFILES,
  evaluateSealedRecipe,
  generateSealedPools,
  prepareSealedCatalog,
  type SealedRecipe,
  type SealedSetId,
  type GeneratedSealedPools,
} from "./sealed";
import { classicFormatProfile } from "./classic-formats";

const facts = listSealedCardFacts();
const catalog = prepareSealedCatalog(facts);
const seed = "0123456789abcdef".repeat(4);
const options = { seed, sessionId: "S1-test" };
const factById = new Map(facts.map((card) => [card.cardId, card]));
const selection = (setId: SealedSetId, count: number) => ({
  setId,
  revision: "v1" as const,
  count,
});
function recipe(
  boosters: SealedRecipe["boosters"],
  extra: Partial<SealedRecipe> = {},
): SealedRecipe {
  return {
    ...DEFAULT_SEALED_RECIPE,
    boosters,
    vital: null,
    sides: "side-swap",
    ...extra,
  };
}
function verifyAllocation(result: GeneratedSealedPools) {
  const ids = result.boosters.map((pack) => pack.packId);
  expect(new Set(ids).size).toBe(ids.length);
  expect(result.pools.flatMap((pool) => pool.boosterIds).sort()).toEqual(
    [...ids].sort(),
  );
  for (const pool of result.pools) {
    const packs = result.boosters.filter((pack) =>
      pool.boosterIds.includes(pack.packId),
    );
    for (const entry of result.recipe.boosters)
      expect(packs.filter((pack) => pack.setId === entry.setId)).toHaveLength(
        entry.count,
      );
    const cards = packs.flatMap((pack) => pack.cards);
    const corp = cards.filter((card) => card.side === "corp").length;
    expect(Math.abs(2 * corp - cards.length)).toBeLessThanOrEqual(1);
    const quantities = new Map<number, number>();
    for (const card of [
      ...cards,
      ...(pool.vitalPack?.cards.map(({ card }) => card) ?? []),
    ])
      quantities.set(card.cardId, (quantities.get(card.cardId) ?? 0) + 1);
    expect(
      pool.possession
        .map(({ cardId, quantity }) => ({ cardId, quantity }))
        .sort((a, b) => a.cardId - b.cardId),
    ).toEqual(
      [...quantities]
        .sort(([a], [b]) => a - b)
        .map(([cardId, quantity]) => ({ cardId, quantity })),
    );
  }
}

describe("Sealed S1 production", () => {
  it("uses the historical A-D slot counts and consumes shared sheets before a refill", () => {
    const result = generateSealedPools(
      catalog,
      recipe([selection("originalset-v1", 10)]),
      options,
    );
    const expected: Record<string, number[]> = {
      A: [1, 4, 3, 0, 1, 3, 2, 1],
      B: [1, 3, 2, 1, 1, 4, 3, 0],
      C: [1, 4, 2, 0, 1, 3, 3, 1],
      D: [1, 3, 3, 1, 1, 4, 2, 0],
    };
    for (const id of Object.keys(expected))
      expect(
        result.boosters.filter((pack) => pack.patternId === id),
      ).toHaveLength(5);
    for (let i = 0; i < 20; i += 4)
      expect(
        new Set(result.boosters.slice(i, i + 4).map((pack) => pack.patternId))
          .size,
      ).toBe(4);
    for (const pack of result.boosters) {
      expect(pack.cards).toHaveLength(15);
      const slots = (["corp", "runner"] as const).flatMap((side) =>
        (["vital", "common", "uncommon", "rare"] as const).map(
          (rarity) =>
            pack.cards.filter(
              (card) => card.side === side && card.rarity === rarity,
            ).length,
        ),
      );
      expect(slots).toEqual(expected[pack.patternId]);
    }
    for (const side of ["corp", "runner"]) {
      const common = result.boosters
        .flatMap((pack) => pack.cards)
        .filter((card) => card.side === side && card.rarity === "common")
        .map((card) => card.cardId);
      expect(common).toHaveLength(70);
      expect(new Set(common.slice(0, 44)).size).toBe(44);
      expect(new Set(common.slice(44)).size).toBe(26);
      expect(new Set(common).size).toBe(44);
      const vital = result.boosters
        .flatMap((pack) => pack.cards)
        .filter((card) => card.side === side && card.rarity === "vital")
        .map((card) => card.cardId);
      expect(vital).toHaveLength(20);
      expect(new Set(vital).size).toBe(20);
    }
    verifyAllocation(result);
  });

  it.each(
    SEALED_BOOSTER_PROFILES.map(
      ({ setId, cardsPerPack }) => [setId, cardsPerPack] as const,
    ),
  )(
    "produces real %s cards with exact slot and product quotas",
    (setId, cardsPerPack) => {
      const r = recipe([selection(setId, cardsPerPack === 8 ? 19 : 10)], {
        sides: "fixed",
      });
      const result = generateSealedPools(catalog, r, options);
      for (const pack of result.boosters) {
        expect(pack.cards).toHaveLength(cardsPerPack);
        for (const card of pack.cards) {
          expect(card.setId).toBe(setId);
          expect(card.rarity).not.toBeNull();
          expect(
            facts.some(
              (f) =>
                f.cardId === card.cardId &&
                f.printingId === card.printingId &&
                f.rarity === card.rarity &&
                f.side === card.side,
            ),
          ).toBe(true);
        }
        if (setId === "classic") {
          expect(pack.cards.filter((c) => c.rarity === "common")).toHaveLength(
            6,
          );
          expect(pack.cards.filter((c) => c.rarity === "rare")).toHaveLength(2);
          expect(pack.cards.some((c) => [57, 58].includes(c.cardId))).toBe(
            false,
          );
          expect(pack.cards.filter((c) => c.side === "corp")).toHaveLength(4);
        } else if (setId !== "originalset-v1") {
          for (const side of ["corp", "runner"]) {
            expect(
              pack.cards.filter(
                (c) => c.side === side && c.rarity === "common",
              ),
            ).toHaveLength(5);
            expect(
              pack.cards.filter(
                (c) => c.side === side && c.rarity === "uncommon",
              ),
            ).toHaveLength(2);
          }
          expect(pack.cards.filter((c) => c.rarity === "rare")).toHaveLength(1);
        }
      }
      if (setId !== "originalset-v1" && setId !== "classic")
        expect(
          result.boosters
            .map((p) => p.cards.find((c) => c.rarity === "rare")!.side)
            .every((side, i, all) => i === 0 || side !== all[i - 1]),
        ).toBe(true);
      verifyAllocation(result);
    },
  );

  it("is reproducible across registry and recipe order, and separates allocation and Vital streams", () => {
    const r = recipe(
      [
        selection("originalset-v1", 5),
        selection("proteus", 3),
        selection("classic", 3),
        selection("maintenance-window", 1),
        selection("chrysalid-matrix", 1),
      ],
      { vital: { id: "original-vital", revision: "v1" } },
    );
    const result = generateSealedPools(catalog, r, options);
    expect(
      generateSealedPools(
        prepareSealedCatalog([...facts].reverse()),
        { ...r, boosters: [...r.boosters].reverse() },
        options,
      ),
    ).toEqual(result);
    const changed = generateSealedPools(catalog, r, {
      ...options,
      allocationRevision: "different",
    });
    expect(changed.boosters).toEqual(result.boosters);
    expect(changed.pools.map((p) => p.vitalPack)).toEqual(
      result.pools.map((p) => p.vitalPack),
    );
    expect(changed.pools.map((p) => p.boosterIds)).not.toEqual(
      result.pools.map((p) => p.boosterIds),
    );
    verifyAllocation(changed);
    const none = generateSealedPools(catalog, { ...r, vital: null }, options);
    expect(none.boosters).toEqual(result.boosters);
    expect(none.pools.map((p) => p.boosterIds)).toEqual(
      result.pools.map((p) => p.boosterIds),
    );
    expect(none.pools.every((p) => p.vitalPack === null)).toBe(true);
    verifyAllocation(none);
    const newSeed = generateSealedPools(catalog, r, {
      ...options,
      seed: "2".repeat(64),
    });
    expect(newSeed.boosters).not.toEqual(result.boosters);
    expect(newSeed.pools.map((p) => p.vitalPack)).not.toEqual(
      result.pools.map((p) => p.vitalPack),
    );
    expect(JSON.stringify(result)).not.toContain(seed);
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });

  it("preserves Tycho 432 in Unlimited Original V sheets without a Sealed ban", () => {
    const result = generateSealedPools(
      catalog,
      recipe([selection("originalset-v1", 11)], {
        vital: DEFAULT_SEALED_RECIPE.vital,
      }),
      options,
    );
    expect(
      result.boosters.flatMap((p) => p.cards).filter((c) => c.cardId === 432),
    ).toHaveLength(1);
    expect(
      result.pools
        .flatMap((p) => p.vitalPack!.cards)
        .some((c) => c.card.cardId === 432),
    ).toBe(false);
    expect(classicFormatProfile("unlimited").bannedCardIds ?? []).not.toContain(
      432,
    );
    expect(classicFormatProfile("revised_constructed").bannedCardIds).toContain(
      432,
    );
  });

  it("retains Signal Lock as Corp Uncommon and allows no fictitious rarity", () => {
    expect(facts.find((c) => c.cardId === 1140)).toMatchObject({
      side: "corp",
      rarity: "uncommon",
    });
    expect(() =>
      prepareSealedCatalog(facts.filter((c) => c.cardId !== 1140)),
    ).toThrow("group_invalid");
    expect(() =>
      prepareSealedCatalog(
        facts.map((c) => (c.cardId === 1140 ? { ...c, rarity: "common" } : c)),
      ),
    ).toThrow("group_invalid");
    expect(() =>
      prepareSealedCatalog(
        facts.filter(
          (c) =>
            !(
              c.setId === "classic" &&
              c.rarity === "rare" &&
              c.side === "corp"
            ),
        ),
      ),
    ).toThrow("group_invalid");
    const extra = facts.find((c) => c.cardId === 1140)!;
    const withAlternate: SealedCardFact = {
      ...extra,
      printingId: extra.printingId + "-variant",
    };
    expect(prepareSealedCatalog([...facts, withAlternate]).fingerprint).toBe(
      catalog.fingerprint,
    );
    expect(() =>
      prepareSealedCatalog([...facts, { ...withAlternate, rarity: "common" }]),
    ).toThrow("group_invalid");
  });
});

describe("Sealed S1 recipe and profile gates", () => {
  it("counts actual 120–240 booster cards, not additional pack or rounded pack counts", () => {
    for (const [setId, count, expected] of [
      ["originalset-v1", 8, 120],
      ["originalset-v1", 12, 180],
      ["originalset-v1", 16, 240],
      ["classic", 15, 120],
      ["classic", 30, 240],
    ] as const)
      expect(
        evaluateSealedRecipe(catalog, recipe([selection(setId, count)]))
          .boosterCardsPerParticipant,
      ).toBe(expected);
    for (const r of [
      recipe([selection("originalset-v1", 7)], {
        vital: DEFAULT_SEALED_RECIPE.vital,
      }),
      recipe([selection("classic", 14)]),
      recipe([selection("originalset-v1", 17)]),
    ])
      expect(() => evaluateSealedRecipe(catalog, r)).toThrow(
        "booster_card_count",
      );
    for (const count of [0, -1, 1.5, NaN])
      expect(() =>
        evaluateSealedRecipe(
          catalog,
          recipe([selection("originalset-v1", count)]),
        ),
      ).toThrow("recipe_invalid");
    expect(() =>
      evaluateSealedRecipe(
        catalog,
        recipe([
          selection("originalset-v1", 4),
          selection("originalset-v1", 4),
        ]),
      ),
    ).toThrow("recipe_invalid");
    for (const format of ["revised_constructed", "one_fifteenth"] as const)
      expect(() =>
        evaluateSealedRecipe(
          catalog,
          recipe([selection("originalset-v1", 10)], { rulesFormatId: format }),
        ),
      ).toThrow("format_not_verified");
  });

  it.each([
    [8, 19],
    [10, 25],
    [12, 28],
    [15, 34],
  ])(
    "proves pure Chrysalid %i cannot support two Corp decks, not a blanket fixed-side ban",
    (n, bound) => {
      const r = recipe([selection("chrysalid-matrix", n!)]);
      expect(evaluateSealedRecipe(catalog, r)).toMatchObject({
        status: "impossible",
        combinedAgendaUpperBound: bound,
        requiredCorpDecks: 2,
      });
      expect(() => generateSealedPools(catalog, r, options)).toThrow(
        "agenda_impossible",
      );
      expect(
        evaluateSealedRecipe(catalog, { ...r, sides: "fixed" }),
      ).toMatchObject({ status: "with-risk", requiredCorpDecks: 1 });
      expect(
        evaluateSealedRecipe(catalog, {
          ...r,
          vital: DEFAULT_SEALED_RECIPE.vital,
        }).status,
      ).toBe("agenda-secured");
    },
  );

  it.each([
    [9, "with-risk"],
    [10, "with-risk"],
    [11, "agenda-secured"],
  ] as const)("examines %i Original + 2 Chrysalid", (n, status) => {
    const r = recipe([
      selection("originalset-v1", n),
      selection("chrysalid-matrix", 2),
    ]);
    expect(evaluateSealedRecipe(catalog, r).status).toBe(status);
  });
  it("allows Chrysalid beyond two and warns of random failure without a pack", () => {
    const r = recipe([selection("chrysalid-matrix", 16)]);
    expect(evaluateSealedRecipe(catalog, r)).toMatchObject({
      status: "with-risk",
      combinedAgendaUpperBound: 38,
    });
    const fixed = recipe([selection("chrysalid-matrix", 10)], {
      sides: "fixed",
      corpParticipant: 0,
    });
    const result = generateSealedPools(catalog, fixed, options);
    expect(result.pools[0].diagnostics.missingRequiredDeck).toBe(
      result.pools[0].diagnostics.agendaPoints < 18,
    );
    expect(result.pools[1].diagnostics.missingRequiredDeck).toBe(false);
    expect(result.pools.every((p) => p.vitalPack === null)).toBe(true);
  });

  it.each(SEALED_VITAL_PROFILES.map((p) => p.id))(
    "draws exactly 14 reviewed cards for %s and keeps their real provenance",
    (id) => {
      const r = recipe([selection("proteus", 10)], {
        vital: { id, revision: "v1" },
      });
      const result = generateSealedPools(catalog, r, options);
      const profile = SEALED_VITAL_PROFILES.find((p) => p.id === id)!;
      expect(result.matchCardPool).toBe(
        id === "original-vital"
          ? "originalset_proteus"
          : "maintenance-window_proteus_repeat-intrusion-patterns",
      );
      for (const pool of result.pools) {
        const pack = pool.vitalPack!;
        expect(pack.cards).toHaveLength(14);
        expect(new Set(pack.cards.map((c) => c.card.cardId)).size).toBe(14);
        for (const role of profile.roles) {
          const cards = pack.cards
            .filter((c) => c.role === role.role)
            .map((c) => c.card);
          expect(cards).toHaveLength(role.count);
          for (const card of cards) {
            expect(role.candidateIds).toContain(card.cardId);
            expect(profile.setIds).toContain(card.setId);
            expect(card.rarity).toBe(factById.get(card.cardId)!.rarity);
            expect(factById.get(card.cardId)!.aiSupported).toBe(true);
            if (role.role === "agenda-2" || role.role === "agenda-3")
              expect(factById.get(card.cardId)!.agendaPoints).toBe(
                role.role === "agenda-2" ? 2 : 3,
              );
          }
        }
        expect(
          pack.cards
            .filter(({ card }) => card.side === "corp")
            .reduce(
              (sum, { card }) => sum + factById.get(card.cardId)!.agendaPoints!,
              0,
            ),
        ).toBe(18);
        expect(pool.diagnostics.missingRequiredDeck).toBe(false);
        for (const count of Object.values(
          pool.diagnostics.reviewedBreakerCopies,
        ))
          expect(count).toBeGreaterThanOrEqual(2);
      }
      verifyAllocation(result);
    },
  );
  it("fails closed when a reviewed candidate or profile no longer has the verified contract", () => {
    expect(() =>
      prepareSealedCatalog(
        facts.map((c) => (c.cardId === 252 ? { ...c, aiSupported: false } : c)),
      ),
    ).toThrow("vital_profile_invalid");
    expect(() =>
      prepareSealedCatalog(
        facts.map((c) =>
          c.cardId === 252 ? { ...c, rulesFingerprint: "new-mechanics" } : c,
        ),
      ),
    ).toThrow("rules-changed");
    expect(() =>
      evaluateSealedRecipe(
        catalog,
        recipe([selection("originalset-v1", 10)], {
          vital: { id: "classic-vital" as never, revision: "v1" },
        }),
      ),
    ).toThrow("profile_unknown");
  });
});
