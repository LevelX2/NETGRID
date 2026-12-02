import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "../card-spec-validation";
import { cardSectionFingerprints } from "../fingerprints";
import { projectEngineCard } from "../projections";
import { cardSpec } from "../specs/testset/maintenance_window_pilot_002_boreas.card-spec";
import {
  projectCardSpecImplementation,
  projectEngineCardDefinition,
} from "./card-spec-engine-projections";

describe("Boreas: declarative installed-position strength", () => {
  it("preserves its static base and generic source/position binding in the engine projection", () => {
    const spec = finalizeCardSpec(cardSpec);
    const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
    const definition = projectEngineCardDefinition(engine, spec);
    const implementation = projectCardSpecImplementation(engine, spec);

    expect(definition.strength).toBe(1);
    expect(definition.numeric.rezCost).toBe(3);
    expect(definition.subroutines).toHaveLength(1);
    expect(implementation.modifiers).toEqual([
      expect.objectContaining({
        kind: "ice_strength",
        sourceZone: "corp_installed",
        amount: 2,
        appliesTo: {
          side: "corp",
          cardType: "ice",
          sourceCardOnly: true,
          position: "outermost",
        },
      }),
    ]);
    expect(implementation.relativeIce).toBeUndefined();
    const modifier = implementation.modifiers?.[0];
    if (!modifier || modifier.kind !== "ice_strength")
      throw new Error("The projected ICE-strength modifier is missing.");
    expect(Object.isFrozen(modifier.appliesTo)).toBe(true);
  });

  it("rejects unsupported positions and source bindings instead of making them unconditional", () => {
    for (const change of [
      { position: "innermost" },
      { sourceCardOnly: "true" },
      { unknownPositionRule: true },
    ]) {
      const spec = JSON.parse(JSON.stringify(cardSpec)) as typeof cardSpec;
      Object.assign(spec.engine.modifiers![0]!.appliesTo, change);
      expect(() => assertCardSpecContract(spec)).toThrow();
    }
    const unboundActivation = JSON.parse(
      JSON.stringify(cardSpec),
    ) as typeof cardSpec;
    Object.assign(unboundActivation.engine.modifiers![0]!, {
      activeWhile: "installed",
    });
    expect(() => assertCardSpecContract(unboundActivation)).toThrow(
      "installed Corp ICE-strength sources require public rezzed activation",
    );
  });
});
