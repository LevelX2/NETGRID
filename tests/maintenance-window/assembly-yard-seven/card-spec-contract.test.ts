import { expect, it } from "vitest";
import { finalizeCardSpec } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c46_assembly-yard-seven.card-spec";

it("registers and freezes the exact approved values, printing and Studio source", () => {
  const spec = finalizeCardSpec(cardSpec);
  expect(JSON.parse(JSON.stringify(spec))).toEqual(cardSpec);
  expect(Object.isFrozen(spec.engine.abilities![0]!.effects[0])).toBe(true);
  expect(spec.identity).toMatchObject({
    cardDefinitionId: 707,
    title: "Assembly Yard Seven",
    side: "corp",
    cardType: "asset",
  });
  expect(spec.engine.characteristics.numeric).toMatchObject({
    rezCost: 3,
    trashCost: 4,
  });
  expect(spec.engine.characteristics.subtypes).toEqual(["asset"]);
  expect(spec.engine.abilities![0]).toMatchObject({
    timing: "corp_main",
    costs: [{ kind: "action", amount: 1 }],
    effects: [
      {
        kind: "install_hq_upgrades_same_fort_then_draw",
        maxCards: 2,
        drawCount: 1,
        installPayment: "normal",
      },
    ],
  });
  expect(spec.printings).toContainEqual(
    expect.objectContaining({
      printingId: "maintenance_window_mw-c46",
      collectorNumber: "MW-C46",
      rarity: "rare",
    }),
  );
  expect(spec.rules.references).toContainEqual({
    source: "project_ruling",
    reference:
      "studio:card:f7597447-4637-43d4-9248-9b1f676b4197-idea-80f38f2d-75fc-4ff9-9bfe-6157109b872d:d33ccc56eaac0663b1c943fb89d56620e4d6f14125202436e63c83fe53281d5d",
  });
});
