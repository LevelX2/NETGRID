import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
} from "./card-spec-validation";
import { cardSpec } from "./specs/maintenance-window/mw_r71_workshop-under-track-four.card-spec";
it("validates independent acquisition and settlement parameters without changing the existing trade", () => {
  for (const fromZone of ["grip", "heap"])
    for (const retainOnDecline of [undefined, true])
      for (const saleCredits of [null, 0, 5])
        for (const trashGripSubtype of [undefined, "chip", "cybernetics"]) {
          const spec = JSON.parse(JSON.stringify(cardSpec));
          const rule = spec.engine.runnerReserveTrade;
          Object.assign(rule, { fromZone, saleCredits });
          delete rule.retainOnDecline;
          delete rule.trashGripSubtype;
          if (retainOnDecline !== undefined)
            rule.retainOnDecline = retainOnDecline;
          if (trashGripSubtype !== undefined)
            rule.trashGripSubtype = trashGripSubtype;
          expect(() => assertCardSpecContract(spec)).not.toThrow();
        }
  for (const patch of [
    { fromZone: "stack" },
    { trashGripSubtype: "" },
    { trashGripSubtype: 3 },
    { retainOnDecline: false },
    { saleCredits: -1 },
    { saleCredits: 1.5 },
    { installDiscount: -1 },
    { actions: 0 },
    { capacity: 2 },
  ]) {
    const spec = JSON.parse(JSON.stringify(cardSpec));
    Object.assign(spec.engine.runnerReserveTrade, patch);
    expect(() => assertCardSpecContract(spec)).toThrow(CardSpecValidationError);
  }
  expect(cardSpec.identity.cardDefinitionId).toBe(1242);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-r71",
    collectorNumber: "MW-R71",
    rarity: "rare",
  });
});
