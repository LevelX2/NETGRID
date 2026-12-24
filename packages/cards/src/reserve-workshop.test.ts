import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
  finalizeCardSpec,
} from "./card-spec-validation";
import { cardSpec } from "./specs/maintenance-window/mw_r71_workshop-under-track-four.card-spec";
import { cardSectionFingerprints } from "./fingerprints";
import { projectEngineCard } from "./projections";
import { projectCardSpecImplementation } from "./engine/card-spec-engine-projections";

it("projects the printed workshop reserve, one-action acquisition and discounted next-turn installation", () => {
  const spec = finalizeCardSpec(cardSpec);
  const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
  expect(engine.engine.characteristics.numeric.installCost).toBe(3);
  const rule = projectCardSpecImplementation(engine, spec).runnerReserveTrade;
  expect(rule).toMatchObject({
    timing: "owner_main_outside_run",
    fromZone: "heap",
    target: ["hardware"],
    capacity: 1,
    actions: 1,
    resolveAt: "next_owner_turn_start",
    saleCredits: null,
    decline: "keep",
    installDiscount: 2,
    installActions: 0,
    onSourceLeave: "return_to_heap",
    visibility: "public",
  });
  expect(rule).not.toHaveProperty("trashGripSubtype");
});

it("validates independent acquisition and settlement parameters without changing the existing trade", () => {
  for (const fromZone of ["grip", "heap"])
    for (const decline of ["keep", "return", "none"])
      for (const saleCredits of [null, 0, 5])
        for (const trashGripSubtype of [undefined, "chip", "cybernetics"]) {
          const spec = JSON.parse(JSON.stringify(cardSpec));
          const rule = spec.engine.runnerReserveTrade;
          Object.assign(rule, { fromZone, saleCredits, decline });
          delete rule.trashGripSubtype;
          if (trashGripSubtype !== undefined)
            rule.trashGripSubtype = trashGripSubtype;
          if (decline === "none" && saleCredits === null)
            expect(() => assertCardSpecContract(spec)).toThrow(
              CardSpecValidationError,
            );
          else {
            expect(() => assertCardSpecContract(spec)).not.toThrow();
            const finalized = finalizeCardSpec(spec);
            const projected = projectCardSpecImplementation(
              projectEngineCard(finalized, cardSectionFingerprints(finalized)),
              finalized,
            ).runnerReserveTrade;
            expect(projected).toMatchObject({
              fromZone, saleCredits, decline,
              target: ["hardware"], capacity: 1, actions: 1,
              resolveAt: "next_owner_turn_start",
              installDiscount: 2, installActions: 0,
              onSourceLeave: "return_to_heap",
            });
            if (trashGripSubtype === undefined)
              expect(projected).not.toHaveProperty("trashGripSubtype");
            else
              expect(projected).toHaveProperty("trashGripSubtype", trashGripSubtype);
          }
        }
  for (const patch of [
    { fromZone: "stack" },
    { trashGripSubtype: "" },
    { trashGripSubtype: 3 },
    { decline: false },
    { decline: "discard" },
    { decline: null },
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
  const missing = JSON.parse(JSON.stringify(cardSpec));
  delete missing.engine.runnerReserveTrade.decline;
  expect(() => assertCardSpecContract(missing)).toThrow(
    CardSpecValidationError,
  );
  expect(cardSpec.identity.cardDefinitionId).toBe(1242);
  expect(cardSpec.printings[0]).toMatchObject({
    printingId: "maintenance_window_mw-r71",
    collectorNumber: "MW-R71",
    rarity: "rare",
  });
});
