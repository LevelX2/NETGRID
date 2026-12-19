import { expect, it } from "vitest";
import { finalizeCardSpec } from "./card-spec-validation";
import { cardSpec as prometheus } from "./specs/maintenance-window/mw_r78_prometheus.card-spec";
import { cardSpec as tribunal } from "./specs/maintenance-window/mw_c79_tribunal.card-spec";

it("keeps ICE and breaker wear amounts independent", () => {
  const spec = JSON.parse(JSON.stringify(prometheus)) as typeof prometheus;
  spec.engine.encounterCompletionIceCounters.sourceStrain = 2;
  expect(
    finalizeCardSpec(spec).engine.encounterCompletionIceCounters,
  ).toMatchObject({
    amount: 1,
    sourceStrain: 2,
  });
});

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
