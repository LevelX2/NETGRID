import { describe, expect, it } from "vitest";
import { finalizeCardSpec } from "./card-spec-validation";
import type { CardSpec } from "./contracts";
import { cardSectionFingerprints } from "./fingerprints";
import { projectEngineCard } from "./projections";
import { projectCardSpecImplementation } from "./engine/card-spec-engine-projections";
import { cardSpec } from "./specs/maintenance-window/mw_r15_hot-plug-bay.card-spec";

describe("normal Hot-Plug Bay CardSpec", () => {
  it("keeps the bilingual source, Rare printing, cost, unique property and repair contract", () => {
    const finalized = finalizeCardSpec(cardSpec);
    expect(finalized.identity).toMatchObject({
      cardDefinitionId: 650,
      title: "Hot-Plug Bay",
      side: "runner",
      cardType: "hardware",
    });
    expect(finalized.text.localizations?.de?.title).toBe("Wechselschacht");
    const engine = projectEngineCard(finalized, cardSectionFingerprints(finalized));
    const implementation = projectCardSpecImplementation(engine, finalized);
    expect(engine.engine.characteristics.numeric.installCost).toBe(5);
    expect(implementation.fortRunWindows).toMatchObject([
      {
        kind: "install_grip_program_before_encounter",
        timing: "after_approach_rezzed_ice_before_encounter",
        cost: { kind: "enter_maintenance" },
        fromZone: "grip",
        cardType: "program",
        installCost: "normal",
        creditDiscount: 3,
        additionalActions: 0,
        visibility: "public",
      },
    ]);
    expect(implementation.modifiers).toContainEqual(
      expect.objectContaining({
        kind: "hand_size",
        operation: "increase",
        amount: 1,
        activeWhile: "installed",
        sourceZone: "runner_installed",
        side: "runner",
        visibility: "public",
      }),
    );
    expect(implementation.unique).toEqual({
      kind: "unique_by_title",
      controller: "runner",
    });
    expect(implementation.maintenance).toEqual({
      repair: { actions: 1, credits: 1, timing: "owner_main_outside_run" },
    });
    expect(finalized.printings[0]).toMatchObject({
      setId: "maintenance-window",
      rarity: "rare",
    });
    expect(finalized.publication.status).toBe("active");
    expect(finalized.rules.references[0]?.reference).toBe(
      "studio:card:mw-r15:3a0c3a271336a16f03e11cd7ed195e4610c8687d8487d52d5cbd16d6c48e2af8",
    );
  });
  it.each([
    ["fromZone", "heap"],
    ["cardType", "hardware"],
    ["installCost", "free"],
    ["additionalActions", 1],
    ["timing", "during_subroutine_resolution"],
  ])("refuses an undeclared %s mechanic", (field, value) => {
    const candidate = JSON.parse(JSON.stringify(cardSpec)) as CardSpec;
    Reflect.set(candidate.engine.fortRunWindows![0]!, String(field), value);
    expect(() => finalizeCardSpec(candidate)).toThrow(
      "unsupported pre-encounter installation contract",
    );
  });
});
