import { expect, it } from "vitest";
import { cardSpec } from "../specs/maintenance-window/mw_r33_troublemaker.card-spec";
import { assertCardSpecContract } from "../card-spec-validation";
import {
  isCorpVirusRezCostRule,
  successfulRunVirusTriggerMatches,
} from "./virus-counter-rules";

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
});
it.each([
  { perCounters: 0, creditsPerGroup: 1 },
  { perCounters: 1.5, creditsPerGroup: 1 },
  { perCounters: 2, creditsPerGroup: -1 },
  { perCounters: 2, creditsPerGroup: 0.5 },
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
  },
);
