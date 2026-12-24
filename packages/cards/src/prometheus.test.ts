import { expect, it } from "vitest";
import { finalizeCardSpec } from "./card-spec-validation";
import { cardSpec as prometheus } from "./specs/maintenance-window/mw_r78_prometheus.card-spec";
import { cardSpec as tribunal } from "./specs/maintenance-window/mw_c79_tribunal.card-spec";
import { cardSectionFingerprints } from "./fingerprints";
import { projectEngineCard } from "./projections";
import { projectCardSpecImplementation } from "./engine/card-spec-engine-projections";

it("projects Prometheus's printed breaker and separate ICE/source wear", () => {
  const spec = finalizeCardSpec(prometheus);
  const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
  expect(engine.engine.characteristics.numeric).toMatchObject({ installCost: 12, memoryCost: 3 });
  expect(engine.engine.characteristics.strength).toEqual({ kind: "fixed", value: 5 });
  const result = projectCardSpecImplementation(engine, spec);
  expect(result.icebreakerAbilities).toEqual([
    expect.objectContaining({ kind: "break_subroutine", cost: { kind: "credit", amount: 1 }, matches: { kind: "any" }, visibility: "public" }),
    expect.objectContaining({ kind: "increase_strength", cost: { kind: "credit", amount: 1 }, amount: 2, duration: "current_encounter", visibility: "public" }),
  ]);
  expect(result.encounterCompletionIceCounters).toMatchObject({
    when: "all_subroutines_broken_by_source",
    counterType: "strain", amount: 1, sourceStrain: 1, visibility: "public",
  });
});


it.each([{ amount: 1, sourceStrain: 2 }, { amount: 3, sourceStrain: 1 }])(
  "keeps ICE and breaker wear amounts independent: %o",
  ({ amount, sourceStrain }) => {
    const raw = JSON.parse(JSON.stringify(prometheus)) as typeof prometheus;
    Object.assign(raw.engine.encounterCompletionIceCounters, { amount, sourceStrain });
    const spec = finalizeCardSpec(raw);
    expect(projectCardSpecImplementation(
      projectEngineCard(spec, cardSectionFingerprints(spec)), spec,
    ).encounterCompletionIceCounters).toMatchObject({
      when: "all_subroutines_broken_by_source", counterType: "strain", amount, sourceStrain,
    });
  },
);

it.each([0, -1, 0.5, Number.MAX_SAFE_INTEGER + 1])(
  "rejects invalid breaker wear %s",
  (sourceStrain) => {
    const spec = JSON.parse(JSON.stringify(prometheus)) as typeof prometheus;
    spec.engine.encounterCompletionIceCounters.sourceStrain = sourceStrain;
    expect(() => finalizeCardSpec(spec)).toThrow(
      /encounterCompletionIceCounters/,
    );
  },
);

it.each([{ when: "all_subroutines_broken" }, { visibility: "private_to_side" }])(
  "rejects a wrong source trigger or hidden effect: %o", (patch) => {
    const spec = JSON.parse(JSON.stringify(prometheus)) as typeof prometheus;
    Object.assign(spec.engine.encounterCompletionIceCounters, patch);
    expect(() => finalizeCardSpec(spec)).toThrow(/encounterCompletionIceCounters/);
  },
);

it("does not allow ICE to claim additional breaker wear", () => {
  const spec = JSON.parse(JSON.stringify(tribunal)) as typeof tribunal;
  Object.assign(spec.engine.encounterCompletionIceCounters, {
    sourceStrain: 1,
  });
  expect(() => finalizeCardSpec(spec)).toThrow(
    /encounterCompletionIceCounters/,
  );
});

it("rejects self-wear on programs without the icebreaker subtype", () => {
  const spec = JSON.parse(JSON.stringify(prometheus)) as typeof prometheus;
  spec.engine.characteristics.subtypes = [];
  expect(() => finalizeCardSpec(spec)).toThrow(
    /encounterCompletionIceCounters/,
  );
});
