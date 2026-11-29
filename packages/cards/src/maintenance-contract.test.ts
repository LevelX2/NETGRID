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

describe("Maintenance Window CardSpec boundary", () => {
  it("preserves the exact bilingual source, printed values and executable descriptor", () => {
    const finalized = finalizeCardSpec(cardSpec);
    expect(finalized.text.localizations?.de?.title).toBe("Flutschott");
    expect(finalized.identity.title).toBe("Floodgate");
    expect(finalized.engine.characteristics.numeric).toMatchObject({
      rezCost: 1,
      trashCost: 3,
    });
    expect(finalized.rules.references).toContainEqual({
      source: "project_ruling",
      reference:
        "studio:card:mw-c22:e3c7b67f7de4d515f27faff2ee9ca4a3861d0835e87cd6c17bea3403be8933dd",
    });
    const projected = projectCardSpecImplementation(
      projectEngineCard(finalized, cardSectionFingerprints(finalized)),
      finalized,
    );
    expect(projected.maintenance).toEqual(finalized.engine.maintenance);
    expect(Object.isFrozen(projected.maintenance?.repair)).toBe(true);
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
    const spec = JSON.parse(JSON.stringify(cardSpec)) as typeof cardSpec;
    mutate(spec.engine.maintenance);
    expect(() => assertCardSpecContract(spec as CardSpec)).toThrow();
  });
});

describe("ordinary maintenance without access protection", () => {
  it("accepts the shared repair contract for a normal Corp root card", () => {
    const candidate = JSON.parse(JSON.stringify(cardSpec)) as CardSpec;
    delete candidate.engine.maintenance!.accessProtection;
    expect(() => finalizeCardSpec(candidate)).not.toThrow();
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
    expect(
      finalizeCardSpec(candidate).engine.maintenance?.accessProtection,
    ).toBeUndefined();
  });
});
