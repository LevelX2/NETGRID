import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  finalizeCardSpec,
} from "./card-spec-validation";
import { cardSectionFingerprints } from "./fingerprints";
import { projectEngineCard } from "./projections";
import { projectCardSpecImplementation } from "./engine/card-spec-engine-projections";
import { cardSpec } from "./specs/maintenance-window/mw_c22_floodgate.card-spec";
import type { CardSpec } from "./contracts";

// The generic maintenance contract has its own explicit fixture. Security Zone
// does not grant maintenance, repair or an access-protection decision.
const maintenanceSpec: CardSpec = {
  ...cardSpec,
  engine: {
    ...cardSpec.engine,
    maintenance: {
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
      accessProtection: {
        timing: "before_runner_trash_decision",
        targets: "other_installed_nodes_and_upgrades_on_source_fort",
        cost: { kind: "enter_maintenance" },
        contribution: {
          amount: 4,
          duration: "current_access",
          replacesOwnPassive: true,
        },
      },
    },
  },
};

describe("Maintenance Window CardSpec boundary", () => {
  it("preserves Security Zone's printing, static protection and paid damage trigger", () => {
    const finalized = finalizeCardSpec(cardSpec);
    expect(finalized.identity.title).toBe("Security Zone");
    expect(finalized.text.localizations?.de?.title).toBe("Sicherheitszone");
    expect(finalized.text.localizations?.de?.flavorText).toMatch(/\S/u);
    expect(finalized.identity.cardDefinitionId).toBe(626);
    expect(finalized.engine.characteristics.numeric).toMatchObject({
      rezCost: 5,
      trashCost: 3,
    });
    expect(finalized.engine.characteristics.subtypes).toEqual([
      "access_control",
    ]);
    expect(finalized.engine.unique).toBeUndefined();
    expect(finalized.engine.maintenance).toBeUndefined();
    expect(finalized.rules.references).toContainEqual({
      source: "project_ruling",
      reference:
        "studio:card:mw-c22:92dd882b2d6df6383a6dbbc3d5377833c438d1bc26694c2c114b2238fdec84d7",
    });
    const projected = projectCardSpecImplementation(
      projectEngineCard(finalized, cardSectionFingerprints(finalized)),
      finalized,
    );
    expect(projected.maintenance).toBeUndefined();
    expect(
      projected.lifecycle?.on_first_other_corp_fort_card_trashed_during_run,
    ).toEqual({ creditCost: 1, netDamage: 1, visibility: "public" });
    expect(finalized.engine.modifiers).toMatchObject(
      ["asset", "upgrade"].map((cardType) => ({
        kind: "trash_cost",
        operation: "increase",
        amount: 3,
        activeWhile: "rezzed",
        appliesTo: { cardType },
        sameServerAsSource: true,
      })),
    );
    expect(projected.modifiers).toEqual(finalized.engine.modifiers);
    expect(Object.isFrozen(projected.modifiers)).toBe(true);
    expect(finalized.printings[0]!.printingId).toBe(
      "maintenance_window_pilot_006_floodgate",
    );
    expect(finalized.printings.map((p) => p.setId)).toEqual([
      "maintenance-window",
    ]);
    expect(finalized.printings[0]!.rarity).toBe("uncommon");
  });
  it.each([
    [
      "root extra",
      (m: any) => {
        m.unmodeled = true;
      },
    ],
    [
      "repair extra",
      (m: any) => {
        m.repair.duringRun = true;
      },
    ],
    [
      "repair negative",
      (m: any) => {
        m.repair.credits = -1;
      },
    ],
    [
      "repair fractional",
      (m: any) => {
        m.repair.actions = 0.5;
      },
    ],
    [
      "repair timing",
      (m: any) => {
        m.repair.timing = "during_run";
      },
    ],
    [
      "cost extra",
      (m: any) => {
        m.accessProtection.cost.counter = "credit";
      },
    ],
    [
      "wrong cost",
      (m: any) => {
        m.accessProtection.cost.kind = "tap_source";
      },
    ],
    [
      "target extra",
      (m: any) => {
        m.accessProtection.targets = "any_card";
      },
    ],
    [
      "effect extra",
      (m: any) => {
        m.accessProtection.contribution.dynamicAmount = true;
      },
    ],
    [
      "duration",
      (m: any) => {
        m.accessProtection.contribution.duration = "run_end";
      },
    ],
    [
      "double passive",
      (m: any) => {
        m.accessProtection.contribution.replacesOwnPassive = false;
      },
    ],
    [
      "amount",
      (m: any) => {
        m.accessProtection.contribution.amount = Number.NaN;
      },
    ],
  ])("rejects an unproved nested contract: %s", (_name, mutate) => {
    const spec = JSON.parse(JSON.stringify(maintenanceSpec)) as CardSpec;
    mutate(spec.engine.maintenance);
    expect(() => assertCardSpecContract(spec as CardSpec)).toThrow();
  });
});

describe("ordinary maintenance without access protection", () => {
  it("accepts the shared repair contract for a normal Corp root card", () => {
    const candidate = JSON.parse(JSON.stringify(maintenanceSpec)) as CardSpec;
    delete candidate.engine.maintenance!.accessProtection;
    const finalized = finalizeCardSpec(candidate);
    const projected = projectCardSpecImplementation(
      projectEngineCard(finalized, cardSectionFingerprints(finalized)),
      finalized,
    );
    expect(projected.maintenance).toEqual({
      repair: { actions: 1, credits: 2, timing: "owner_main_outside_run" },
    });
  });
  it("accepts an installed Runner hardware contract without inventing a Corp ability", async () => {
    const { cardSpec: hardware } =
      await import("./specs/originalset-v1/onr_v1_145_wutech-mem-chip.card-spec");
    const candidate: CardSpec = {
      ...hardware,
      engine: {
        ...hardware.engine,
        maintenance: {
          repair: { actions: 1, credits: 1, timing: "owner_main_outside_run" },
        },
      },
    };
    const finalized = finalizeCardSpec(candidate);
    expect(finalized.engine.maintenance?.accessProtection).toBeUndefined();
    const projected = projectCardSpecImplementation(
      projectEngineCard(finalized, cardSectionFingerprints(finalized)),
      finalized,
    );
    expect(projected.maintenance).toEqual({
      repair: { actions: 1, credits: 1, timing: "owner_main_outside_run" },
    });
  });
});
