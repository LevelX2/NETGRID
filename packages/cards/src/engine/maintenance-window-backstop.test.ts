import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "../card-spec-validation";
import { cardSpec } from "../specs/maintenance-window/mw_c66_backstop.card-spec";
import { cardSectionFingerprints } from "../fingerprints";
import { projectEngineCard } from "../projections";
import {
  projectEngineCardDefinition,
  projectCardSpecImplementation,
} from "./card-spec-engine-projections";

it("binds the approved Backstop identity, printing, localized title and generic modifier", () => {
  const spec = finalizeCardSpec(cardSpec);
  expect(spec.identity).toMatchObject({
    cardDefinitionId: 1235,
    title: "Backstop",
    side: "corp",
    cardType: "upgrade",
  });
  expect(spec.text.schemaVersion).toBe("canonical-card-text-v1");
  expect(spec.text.localizations?.de?.title).toBe("Gegenlager");
  expect(spec.rules.references).toEqual([
    {
      source: "project_ruling",
      reference:
        "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-98c2c964-13ca-4499-bb01-550f53e529c7:85a596a3d283d85aacb0bb1834ed2b744681a17375fbd0a3d479fb761f175394",
    },
  ]);
  expect(spec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-c66",
    collectorNumber: "MW-C66",
  });
  const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
  expect(projectEngineCardDefinition(engine, spec).numeric).toMatchObject({
    rezCost: 2,
    trashCost: 3,
  });
  const implementation = projectCardSpecImplementation(engine, spec);
  expect(implementation.modifiers).toEqual([
    {
      kind: "ice_strength",
      operation: "increase",
      amount: 2,
      activeWhile: "rezzed",
      sourceZone: "corp_root",
      visibility: "public",
      appliesTo: {
        side: "corp",
        cardType: "ice",
        sameServerAsSource: true,
        position: "innermost",
      },
    },
  ]);
  const modifier = implementation.modifiers![0]!;
  if (modifier.kind !== "ice_strength")
    throw Error("missing_strength_modifier");
  expect(Object.isFrozen(modifier.appliesTo)).toBe(true);
});

it("accepts independent positional, fort, subtype, encounter and sign parameters; rejects unknown positions", () => {
  for (const position of ["innermost", "outermost", "only"])
    for (const sameServerAsSource of [true, false])
      for (const operation of ["increase", "reduce"]) {
        const spec = JSON.parse(JSON.stringify(cardSpec)) as typeof cardSpec;
        Object.assign(spec.engine.modifiers[0]!, { operation, amount: 3 });
        Object.assign(spec.engine.modifiers[0]!.appliesTo, {
          position,
          sameServerAsSource,
          subtype: "wall",
          encounteredOnly: true,
        });
        expect(() => assertCardSpecContract(spec)).not.toThrow();
      }
  const bad = JSON.parse(JSON.stringify(cardSpec)) as typeof cardSpec;
  Object.assign(bad.engine.modifiers[0]!.appliesTo, { position: "middle" });
  expect(() => assertCardSpecContract(bad)).toThrow();
});
