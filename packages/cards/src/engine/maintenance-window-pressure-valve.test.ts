import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "../card-spec-validation";
import { cardSectionFingerprints } from "../fingerprints";
import { projectEngineCard, projectPublicCard } from "../projections";
import { projectCardSpecImplementation } from "./card-spec-engine-projections";
import { cardSpec } from "../specs/testset/maintenance_window_pilot_004_pressure-valve.card-spec";

function copySpec(): typeof cardSpec {
  return JSON.parse(JSON.stringify(cardSpec)) as typeof cardSpec;
}

describe("Pressure Valve: bound experimental CardSpec", () => {
  it("keeps the canonical bilingual text, unique header and testset-only printing", () => {
    const spec = finalizeCardSpec(cardSpec);
    const fingerprints = cardSectionFingerprints(spec);
    const view = projectPublicCard(spec, fingerprints);
    expect(view.title).toBe("Pressure Valve");
    expect(view.rulesText).toBe(
      "1 credit, trash Pressure Valve: The ice on this data fort that the Runner is currently encountering gets +2 strength until the end of this encounter.",
    );
    expect(view.localizations?.de).toMatchObject({
      title: "Überdruckventil",
      rulesText:
        "1 Credit, trashe Überdruckventil: Das ICE auf diesem Datenfort, dem der Runner gerade begegnet, erhält bis zum Ende dieser Begegnung +2 Stärke.",
    });
    expect(view.numeric).toMatchObject({
      rezCost: 1,
      trashCost: 2,
      installCost: null,
    });
    expect(view.subtypes).toEqual([]);
    expect(view.printings.map((printing) => printing.setId)).toEqual([
      "testset",
    ]);
    expect(spec.engine.unique).toEqual({
      kind: "unique_by_title",
      controller: "corp",
    });
    expect(spec.rules.references).toContainEqual({
      source: "project_ruling",
      reference:
        "studio:card:mw-c21:870187aabd19bdef1cdec9eb6856fd756c646982622a1e7a6f7d6fbbf541f851",
    });
    const implementation = projectCardSpecImplementation(
      projectEngineCard(spec, fingerprints),
      spec,
    );
    expect(implementation.abilities?.[0]).toMatchObject({
      timing: "corp_encounter",
      costs: [
        { kind: "credit", amount: 1 },
        { kind: "trash_source", amount: 1 },
      ],
      effects: [
        {
          kind: "add_current_encounter_ice_strength",
          target: "encountered_ice_on_source_fort",
          amount: 2,
          expires: "encounter_end",
          visibility: "public",
        },
      ],
    });
    expect(Object.isFrozen(implementation.abilities?.[0]?.effects)).toBe(true);
  });

  it("rejects another lifetime, target, variable amount, unknown field or suspended composition", () => {
    for (const change of [
      { expires: "turn_end" },
      { target: "chosen_installed_ice" },
      { amount: 0 },
      { amount: -2 },
      { amount: { kind: "derived" } },
      { futureTarget: true },
    ]) {
      const spec = copySpec();
      Object.assign(spec.engine.abilities[0]!.effects[0]!, change);
      expect(() => assertCardSpecContract(spec)).toThrow();
    }
    const wrongWindow = copySpec();
    Object.assign(wrongWindow.engine.abilities[0]!, { timing: "corp_main" });
    expect(() => assertCardSpecContract(wrongWindow)).toThrow();
    const compound = copySpec();
    compound.engine.abilities[0]!.effects.push({
      ...compound.engine.abilities[0]!.effects[0]!,
    });
    expect(() => assertCardSpecContract(compound)).toThrow(
      "one immediate activated corp_encounter effect",
    );
  });
});
