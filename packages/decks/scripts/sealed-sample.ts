/** Isolated S1 collation evidence, not a game simulation or release gate.
 * Run from root: node --import tsx packages/decks/scripts/sealed-sample.ts
 * 500 independent keyed sample sessions = 1,000 correlated participant pools per row.
 */
import assert from "node:assert/strict";
import { listSealedCardFacts } from "@netgrid/catalog";
import { matchKeyedDigest } from "@netgrid/shared";
import {
  DEFAULT_SEALED_RECIPE,
  SEALED_BOOSTER_PROFILES,
  evaluateSealedRecipe,
  generateSealedPools,
  prepareSealedCatalog,
  type SealedRecipe,
  type SealedSetId,
} from "../src/sealed";

const startSeed = "20261227".repeat(8);
const sessions = 500;
const catalog = prepareSealedCatalog(listSealedCardFacts());
const selection = (setId: SealedSetId, count: number) => ({
  setId,
  revision: "v1" as const,
  count,
});
const fixed = (
  boosters: SealedRecipe["boosters"],
  vital: SealedRecipe["vital"] = null,
): SealedRecipe => ({
  ...DEFAULT_SEALED_RECIPE,
  boosters,
  vital,
  sides: "fixed",
});
const cases = [
  ...SEALED_BOOSTER_PROFILES.map(
    ({ setId, cardsPerPack }) =>
      [setId, fixed([selection(setId, cardsPerPack === 8 ? 19 : 10)])] as const,
  ),
  [
    "original-vital",
    fixed([selection("originalset-v1", 10)], DEFAULT_SEALED_RECIPE.vital),
  ] as const,
  [
    "chrysalid-vital",
    fixed([selection("chrysalid-matrix", 10)], DEFAULT_SEALED_RECIPE.vital),
  ] as const,
  [
    "9+2",
    fixed([selection("originalset-v1", 9), selection("chrysalid-matrix", 2)]),
  ] as const,
  [
    "10+2",
    fixed([selection("originalset-v1", 10), selection("chrysalid-matrix", 2)]),
  ] as const,
  [
    "11+2",
    fixed([selection("originalset-v1", 11), selection("chrysalid-matrix", 2)]),
  ] as const,
];
console.log(
  JSON.stringify({
    startSeed,
    sessions,
    poolsPerRow: sessions * 2,
    catalogFingerprint: catalog.fingerprint,
  }),
);
for (const [name, recipe] of cases) {
  const limits = evaluateSealedRecipe(catalog, recipe);
  const swap = evaluateSealedRecipe(catalog, { ...recipe, sides: "side-swap" });
  let poolFailures = 0,
    pairFailures = 0,
    fixedCorpFailures = 0,
    sum = 0,
    min = Infinity,
    max = 0;
  let slotViolations = 0,
    allocationViolations = 0;
  for (let i = 0; i < sessions; i++) {
    // All rows with identical production recipe share the same corresponding start value/session.
    const result = generateSealedPools(catalog, recipe, {
      sessionId: "sample-" + i,
      seed: matchKeyedDigest(startSeed, "sealed-sample-v1/" + i),
    });
    const identifiers = result.boosters.map((p) => p.packId);
    if (
      new Set(identifiers).size !== identifiers.length ||
      result.pools
        .flatMap((p) => p.boosterIds)
        .sort()
        .join() !== [...identifiers].sort().join()
    )
      allocationViolations++;
    for (const pool of result.pools) {
      const packs = result.boosters.filter((p) =>
        pool.boosterIds.includes(p.packId),
      );
      const cards = packs.flatMap((p) => p.cards);
      const corp = cards.filter((c) => c.side === "corp").length;
      if (
        cards.length !== limits.boosterCardsPerParticipant ||
        Math.abs(2 * corp - cards.length) > 1 ||
        recipe.boosters.some(
          (entry) =>
            packs.filter((p) => p.setId === entry.setId).length !== entry.count,
        )
      )
        allocationViolations++;
      const points = pool.diagnostics.agendaPoints;
      min = Math.min(min, points);
      max = Math.max(max, points);
      sum += points;
      if (points < 18) poolFailures++;
    }
    const [a, b] = result.pools;
    if (a.diagnostics.agendaPoints < 18 || b.diagnostics.agendaPoints < 18)
      pairFailures++;
    if (a.diagnostics.missingRequiredDeck) fixedCorpFailures++;
    for (const pack of result.boosters) {
      // Independent explicit count expectations, not derived from production code.
      const slot = (side: string, rarity: string) =>
        pack.cards.filter((c) => c.side === side && c.rarity === rarity).length;
      const corp = [
        slot("corp", "vital"),
        slot("corp", "common"),
        slot("corp", "uncommon"),
        slot("corp", "rare"),
      ];
      const runner = [
        slot("runner", "vital"),
        slot("runner", "common"),
        slot("runner", "uncommon"),
        slot("runner", "rare"),
      ];
      const pattern = [...corp, ...runner].join();
      if (pack.setId === "originalset-v1") {
        const original: Record<string, string> = {
          A: "1,4,3,0,1,3,2,1",
          B: "1,3,2,1,1,4,3,0",
          C: "1,4,2,0,1,3,3,1",
          D: "1,3,3,1,1,4,2,0",
        };
        if (pack.cards.length !== 15 || pattern !== original[pack.patternId])
          slotViolations++;
      } else if (pack.setId === "classic") {
        if (pack.cards.length !== 8 || pattern !== "0,3,0,1,0,3,0,1")
          slotViolations++;
      } else if (
        pack.cards.length !== 15 ||
        !["0,5,2,1,0,5,2,0", "0,5,2,0,0,5,2,1"].includes(pattern)
      )
        slotViolations++;
    }
  }
  console.log(
    JSON.stringify({
      name,
      boosterCards: limits.boosterCardsPerParticipant,
      pack: recipe.vital?.id ?? null,
      fixedStatus: limits.status,
      swapStatus: swap.status,
      combinedUpper: limits.combinedAgendaUpperBound,
      individualLower: limits.individualAgendaLowerBound,
      poolFailures,
      poolFailureRate: poolFailures / (2 * sessions),
      pairFailures,
      pairFailureRate: pairFailures / sessions,
      fixedCorpFailures,
      fixedCorpFailureRate: fixedCorpFailures / sessions,
      min,
      max,
      mean: sum / (2 * sessions),
      slotViolations,
      allocationViolations,
    }),
  );
  assert.equal(slotViolations, 0);
  assert.equal(allocationViolations, 0);
}
