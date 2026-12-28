import { expect, it } from "vitest";
import { assertCardSpecContract } from "../../../packages/cards/src/card-spec-validation";
import { cardSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c31_shift-planner.card-spec";

it("registers the approved bilingual nonunique Node and exact Studio revision through ordinary discovery", () => {
  expect(() => assertCardSpecContract(cardSpec)).not.toThrow();
  expect(cardSpec.identity).toMatchObject({
    cardDefinitionId: 683,
    title: "Tessa Ried, Dispatch",
    side: "corp",
    cardType: "asset",
  });
  expect(cardSpec.text.localizations.de.title).toBe("Tessa Ried, Disposition");
  expect(cardSpec.engine.characteristics.numeric).toMatchObject({
    rezCost: 0,
    trashCost: 3,
  });
  expect(cardSpec.printings).toContainEqual(
    expect.objectContaining({
      printingId: "maintenance_window_mw-c31",
      setId: "maintenance-window",
      collectorNumber: "MW-C31",
      rarity: "uncommon",
    }),
  );
  expect(cardSpec.rules.references[0]!.reference).toBe(
    "studio:card:mw-c31:36677660e06cded30611ddfefd79f0ff4438345569f39ee30fc173593b27dd54",
  );
  expect(cardSpec.engine).not.toHaveProperty("unique");
  expect(cardSpec.engine).not.toHaveProperty("maintenance");
  expect(cardSpec.engine.abilities[0]).toMatchObject({
    timing: "corp_main",
    costs: [{ kind: "action", amount: 1 }],
    effects: [
      {
        kind: "corp_rd_top_reorder_then_draw",
        maxLookCount: 3,
        drawCount: 1,
        visibility: "hidden_info_barrier",
      },
    ],
  });
  expect(cardSpec.engine.abilities[0]).not.toHaveProperty("limit");
});
