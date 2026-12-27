import { expect, it } from "vitest";
import type { VisibleCard, VisibleEffectiveIceRunQuote } from "@netgrid/shared";
import { visibleIceRunHazardsForQuote } from "./visible-run-hazards";

// Both recorded Lab failures encountered Pocket Virtual Reality's two traces.
// b3 had Icepick installed; b4 considered the same source from its grip.
const quote: VisibleEffectiveIceRunQuote = {
  iceInstanceId: "installed-position-v2:2",
  iceDefinitionId: 472,
  effectiveStrength: 4,
  iceGeometry: { kind: "installed", outerIceCount: 0 },
  encounterStrength: 4,
  encounterTemporaryTraceCredits: 4,
  subroutines: [0, 1].map((printedIndex) => ({
    id: String(printedIndex),
    type: "initiate_trace",
    traceLimit: 6,
    traceSuccessEffect: { type: "add_tag", amount: 1 },
    sourceDefinitionId: 472,
    textSource: { definitionId: 472, printedIndex },
  })),
};
const ice: VisibleCard = {
  instanceId: quote.iceInstanceId,
  definitionId: 472,
  known: true,
  rezzed: true,
  type: "ice",
  subtypes: ["sentry"],
  strength: 4,
  effectiveRunQuote: quote,
};
function icepick(instanceId: string): VisibleCard {
  return {
    instanceId,
    definitionId: 1184,
    known: true,
    type: "program",
    subtypes: ["icebreaker"],
    strength: 5,
    rezzed: true,
    faceup: true,
    owner: "runner",
    controller: "runner",
  };
}
it.each([1, 2])(
  "quotes Pocket Virtual Reality's two traces with %i physical returning breakers",
  (count) => {
    const rig = ["c7b5", "other-icepick"].slice(0, count).map(icepick);
    const before = structuredClone(rig);
    const hazards = visibleIceRunHazardsForQuote({
      quote,
      ice,
      iceIndex: 0,
      rigCards: rig,
      creditBudget: 2,
      visibleCorpBidCapacity: 15,
      breakerStrengths: new Map(),
      additionalBreakCostPerSubroutine: 0,
      traceRulesProfile: "modern_open",
    });
    const paidBreaks = hazards.flatMap((projection) =>
      projection.avoidancePayment?.kind === "breaker"
        ? [projection.avoidancePayment.assessment]
        : [],
    );
    expect(paidBreaks).toHaveLength(count);
    expect(
      new Set(paidBreaks.map((break_) => break_.breakerInstanceId)),
    ).toEqual(new Set(rig.map((card) => card.instanceId)));
    expect(paidBreaks.every((break_) => break_.sourceReturnsToGrip)).toBe(true);
    expect(hazards.map((projection) => projection.hazard.unavoidable)).toEqual([
      false,
      count === 1,
    ]);
    expect(rig).toEqual(before);
  },
);
