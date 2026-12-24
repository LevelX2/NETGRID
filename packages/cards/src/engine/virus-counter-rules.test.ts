import { expect, it } from "vitest";
import { cardSpec } from "../specs/maintenance-window/mw_r33_troublemaker.card-spec";
import { assertCardSpecContract, finalizeCardSpec } from "../card-spec-validation";
import { cardSectionFingerprints } from "../fingerprints";
import { projectEngineCard } from "../projections";
import { projectCardSpecImplementation } from "./card-spec-engine-projections";
import {
  isCorpVirusRezCostRule,
  successfulRunVirusTriggerMatches,
} from "./virus-counter-rules";

it("projects the printed shared Chaos pool and the one-credit charge per pair", () => {
  const spec = finalizeCardSpec(cardSpec);
  const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
  expect(engine.engine.characteristics.numeric).toMatchObject({ installCost: 2, memoryCost: 1 });
  expect(projectCardSpecImplementation(engine, spec).virusCounter).toMatchObject({
    counterKind: "chaos",
    addOnSuccessfulRun: {
      timing: "run_success",
      requiresPassedIce: true,
      server: "any",
      counterScope: { kind: "shared_corp_pool" },
      amount: 1,
      visibility: "public",
    },
    iceRezCost: {
      kind: "pay_per_counter_group_then_remove_groups",
      counterSource: "corp_purgeable_runner_virus_counter",
      perCounters: 2,
      creditsPerGroup: 1,
      visibility: "public",
    },
  });
});

it.each([
  { perCounters: 3, creditsPerGroup: 2 },
  { perCounters: 4, creditsPerGroup: 0 },
])("validates independent group parameters %o", (p) => {
  const spec = JSON.parse(JSON.stringify(cardSpec)) as typeof cardSpec;
  Object.assign(spec.engine.virusCounter.iceRezCost, p);
  expect(isCorpVirusRezCostRule(spec.engine.virusCounter.iceRezCost)).toBe(
    true,
  );
  expect(() => assertCardSpecContract(spec)).not.toThrow();
  const finalized = finalizeCardSpec(spec);
  const projected = projectCardSpecImplementation(
    projectEngineCard(finalized, cardSectionFingerprints(finalized)),
    finalized,
  ).virusCounter;
  expect(projected?.iceRezCost).toMatchObject(p);
});
it.each([
  { perCounters: 0, creditsPerGroup: 1 },
  { perCounters: 1.5, creditsPerGroup: 1 },
  { perCounters: 2, creditsPerGroup: -1 },
  { perCounters: 2, creditsPerGroup: 0.5 },
  { counterSource: "source_card" },
  { visibility: "private_to_side" },
])("rejects malformed group parameters %o", (p) => {
  const spec = JSON.parse(JSON.stringify(cardSpec)) as typeof cardSpec;
  Object.assign(spec.engine.virusCounter.iceRezCost, p);
  expect(isCorpVirusRezCostRule(spec.engine.virusCounter.iceRezCost)).toBe(
    false,
  );
  expect(() => assertCardSpecContract(spec)).toThrow();
});
it.each(["hq", "rd", "archives", "remote"] as const)(
  "shares exact passage-gated trigger semantics for %s",
  (targetKind) => {
    const trigger = cardSpec.engine.virusCounter.addOnSuccessfulRun;
    expect(
      successfulRunVirusTriggerMatches(trigger, {
        targetKind,
        hasPassedIce: false,
      }),
    ).toBe(false);
    expect(
      successfulRunVirusTriggerMatches(trigger, {
        targetKind,
        hasPassedIce: true,
      }),
    ).toBe(true);
    expect(
      successfulRunVirusTriggerMatches(
        { ...trigger, server: "central" },
        { targetKind, hasPassedIce: true },
      ),
    ).toBe(targetKind !== "remote");
    expect(successfulRunVirusTriggerMatches(
      { ...trigger, server: "subsidiary_data_fort" },
      { targetKind, hasPassedIce: true },
    )).toBe(targetKind === "remote");
    expect(successfulRunVirusTriggerMatches(
      { ...trigger, server: "hq" },
      { targetKind, hasPassedIce: true },
    )).toBe(targetKind === "hq");
  },
);
