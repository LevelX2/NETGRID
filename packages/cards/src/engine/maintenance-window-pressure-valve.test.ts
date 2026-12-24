import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "../card-spec-validation";
import { cardSectionFingerprints } from "../fingerprints";
import { projectEngineCard, projectPublicCard } from "../projections";
import { projectCardSpecImplementation } from "./card-spec-engine-projections";
import { cardSpec } from "../specs/maintenance-window/mw_c21_pressure-valve.card-spec";

const reference = /^studio:card:mw-c21:[a-f0-9]{64}$/;
const copy = () => JSON.parse(JSON.stringify(cardSpec)) as typeof cardSpec;

describe("Load Regulator: canonical active CardSpec", () => {
  it("keeps the approved bilingual card, identity, nonunique header and printing", () => {
    const spec = finalizeCardSpec(cardSpec);
    const fingerprints = cardSectionFingerprints(spec);
    const view = projectPublicCard(spec, fingerprints);
    expect(spec.identity.cardDefinitionId).toBe(624);
    expect(view.title).toBe("Load Regulator");
    expect(view.localizations?.de?.title).toBe("Lastregler");
    expect(view.rulesText).toBe(spec.text.rulesText);
    expect(view.localizations?.de?.rulesText).toBe(
      spec.text.localizations!.de.rulesText,
    );
    expect(view.numeric).toMatchObject({
      rezCost: 2,
      trashCost: 3,
      installCost: null,
    });
    expect(view.subtypes).toEqual(["control_system"]);
    expect(spec.engine.unique).toBeUndefined();
    expect(spec.printings[0]).toMatchObject({
      printingId: "maintenance_window_pilot_004_pressure-valve",
      setId: "maintenance-window",
      rarity: "common",
    });
    expect(spec.rules.references).toContainEqual({
      source: "project_ruling",
      reference: expect.stringMatching(reference),
    });
    const implementation = projectCardSpecImplementation(
      projectEngineCard(spec, fingerprints),
      spec,
    );
    expect(implementation.abilities?.[0]).toMatchObject({
      timing: "corp_encounter",
      costs: [],
      limit: { kind: "once_per_run_per_source", scope: "source" },
      effects: [
        {
          kind: "add_current_encounter_ice_strength",
          target: "encountered_ice_on_source_fort",
          amount: 4,
          expires: "encounter_end",
          visibility: "public",
          encounterEndCounter: {
            counterType: "strain",
            amount: 1,
            counterEffect: {
              kind: "ice_strength",
              amountPerCounter: -1,
              minimumStrength: 0,
            },
          },
        },
      ],
    });
    expect(implementation.abilities?.[1]).toMatchObject({
      timing: "corp_main",
      costs: [
        { kind: "action", amount: 1 },
        { kind: "credit", amount: 1 },
      ],
      effects: [
        {
          kind: "remove_all_counters_from_own_same_fort_ice",
          counterType: "strain",
          visibility: "public",
        },
      ],
    });
    expect(Object.isFrozen(implementation.abilities?.[0]?.effects)).toBe(true);
  });

  it("rejects invalid bonus lifetime, aftermath, composition and repair timing", () => {
    for (const change of [
      { expires: "turn_end" },
      { target: "chosen_installed_ice" },
      { amount: 0 },
      { amount: -2 },
      { futureTarget: true },
    ]) {
      const spec = copy();
      Object.assign(spec.engine.abilities[0]!.effects[0]!, change);
      expect(() => assertCardSpecContract(spec)).toThrow();
    }
    for (const change of [
      { amount: 0 },
      { counterType: "virus" },
      { counterEffect: { kind: "ice_strength", amountPerCounter: 1 } },
      { unknown: true },
    ]) {
      const spec = copy();
      const effect = spec.engine.abilities[0]!.effects[0]!;
      if (effect.kind !== "add_current_encounter_ice_strength")
        throw Error("missing strength effect");
      Object.assign(effect.encounterEndCounter, change);
      expect(() => assertCardSpecContract(spec)).toThrow();
    }
    const compound = copy();
    const compoundAbility = compound.engine.abilities[0]!;
    Object.assign(compoundAbility, {
      effects: [...compoundAbility.effects, compoundAbility.effects[0]!],
    });
    expect(() => assertCardSpecContract(compound)).toThrow(
      "one immediate activated corp_encounter effect",
    );
    const wrongRepair = copy();
    Object.assign(wrongRepair.engine.abilities[1]!, { timing: "corp_paid" });
    expect(() => assertCardSpecContract(wrongRepair)).toThrow();
  });
});
