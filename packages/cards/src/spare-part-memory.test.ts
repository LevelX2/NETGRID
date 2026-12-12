import { expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
} from "./card-spec-validation";
import { cardSpec } from "./specs/maintenance-window/mw_r65_k-2-socket-adapter.card-spec";
it("validates the independent spare target, action price and conditional capacity", () => {
  for (const target of ["hardware", "program"])
    for (const actions of [1, 2])
      for (const memoryBonus of [1, 3]) {
        const spec = JSON.parse(JSON.stringify(cardSpec));
        Object.assign(spec.engine.runnerSparePartMemory, {
          target,
          actions,
          memoryBonus,
        });
        expect(() => assertCardSpecContract(spec)).not.toThrow();
      }
  for (const patch of [
    { target: "resource" },
    { fromZone: "grip" },
    { capacity: 2 },
    { actions: 0 },
    { actions: 1.5 },
    { memoryBonus: 0 },
    { memoryBonus: -1 },
    { onSourceLeave: "trash" },
    { extra: true },
  ]) {
    const spec = JSON.parse(JSON.stringify(cardSpec));
    Object.assign(spec.engine.runnerSparePartMemory, patch);
    expect(() => assertCardSpecContract(spec)).toThrow(CardSpecValidationError);
  }
  const corp = JSON.parse(JSON.stringify(cardSpec));
  Object.assign(corp.identity, { side: "corp" });
  expect(() => assertCardSpecContract(corp)).toThrow(CardSpecValidationError);
});
