import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "./card-spec-validation";
import { cardSectionFingerprints } from "./fingerprints";
import { projectEngineCard } from "./projections";
import {
  projectCardSpecImplementation,
  projectEngineCardDefinition,
} from "./engine/card-spec-engine-projections";
import { cardSpec } from "./specs/chrysalid-matrix/chrysalid_matrix_cm-c011_a-fist-in-the-jar.card-spec";

it("certifies the Corp Unique asset, bilingual text, and published printing", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity).toMatchObject({
    cardDefinitionId: 1011,
    cardType: "asset",
    side: "corp",
  });
  const spec = finalizeCardSpec(cardSpec);
  const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
  expect(projectEngineCardDefinition(engine, spec).numeric).toMatchObject({
    rezCost: 2,
    trashCost: 0,
  });
  const implementation = projectCardSpecImplementation(engine, spec);
  expect(implementation.accessEffects).toEqual([
    expect.objectContaining({
      kind: "on_access",
      sourceZones: ["installed"],
      installedSourceActivation: "any_rez_state",
      capabilityKey: "access_persistent_fort_run_lock",
      effects: [
        {
          kind: "lock_runs_to_accessed_fort_until_success",
          counterType: "jar",
          visibility: "hidden_info_barrier",
        },
      ],
    }),
  ]);
  expect(cardSpec.engine.unique).toEqual({
    kind: "unique_by_title",
    controller: "corp",
  });
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "chrysalid_matrix_cm-c011",
    rarity: "rare",
  });
  expect(cardSpec.text.rulesText).toContain(
    "Runner may run only on the marked fort. On a successful run there, remove all Jar counters from the game.",
  );
  expect(cardSpec.text.localizations.de.rulesText).toContain(
    "Der Runner darf Runs nur auf das markierte Fort durchführen. Entferne bei einem erfolgreichen Run auf dieses Fort alle Glasmarker aus dem Spiel.",
  );
});

it.each(["central zone", "optional", "wrong counter"] as const)(
  "rejects a malformed Jar placement: %s",
  (problem) => {
    const changed = JSON.parse(JSON.stringify(cardSpec)) as {
      engine: {
        accessEffects: {
          sourceZones: string[];
          optional?: boolean;
          effects: { counterType: string }[];
        }[];
      };
    };
    const effect = changed.engine.accessEffects[0]!;
    if (problem === "central zone") effect.sourceZones.push("hq");
    else if (problem === "optional") effect.optional = true;
    else effect.effects[0]!.counterType = "spy";
    expect(() =>
      assertCardSpecContract(changed as unknown as typeof cardSpec),
    ).toThrow(/mandatory installed access/);
  },
);
