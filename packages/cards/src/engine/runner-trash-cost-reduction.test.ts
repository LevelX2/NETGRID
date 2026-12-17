import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
} from "../card-spec-validation";
import { cardSpec as derek } from "../specs/repeat-intrusion-patterns/rip_r054_derek-street-ronin.card-spec";
import { runnerTrashCostReduction } from "./runner-trash-cost-reduction";

function cloneSerializable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

describe("Runner trash-price profile", () => {
  it("preserves independent zero/non-default discounts and Corp removal prices with explicit prevention semantics", () => {
    for (const amount of [0, 1, 3])
      for (const credits of [0, 1, 4])
        for (const preventable of [true, false]) {
          const card = cloneSerializable(derek);
          for (const modifier of card.engine.modifiers)
            Object.assign(modifier, { amount });
          Object.assign(card.engine.corpTrashInstalledRunnerSource, {
            trashCannotBePrevented: !preventable,
            cost: { clicks: 1, credits },
          });
          expect(() => assertCardSpecContract(card)).not.toThrow();
          expect(
            runnerTrashCostReduction(card.engine.modifiers[0])?.amount,
          ).toBe(amount);
        }
  });

  it("rejects malformed, unsupported and ambiguous discount profiles", () => {
    for (const patch of [
      { amount: -1 },
      { amount: 0.5 },
      { operation: "increase" },
      { side: "corp" },
      { sameServerAsSource: true },
      { targetScope: "installed" },
      { appliesTo: { cardType: "ice" } },
      { appliesTo: { cardType: "asset", subtype: "advertisement" } },
      { activeWhile: "rezzed" },
      { sourceZone: "corp_root" },
      { visibility: "private_to_side" },
      { includeSource: true },
    ]) {
      const card = cloneSerializable(derek);
      Object.assign(card.engine.modifiers[0]!, patch);
      expect(() => assertCardSpecContract(card)).toThrow(
        CardSpecValidationError,
      );
    }
  });

  it("requires a boolean prevention contract and an integral nonnegative printed removal price", () => {
    for (const patch of [
      { trashCannotBePrevented: null },
      { trashCannotBePrevented: "false" },
      { cost: { clicks: 1, credits: -1 } },
      { cost: { clicks: 1, credits: 0.5 } },
      { cost: { clicks: 0, credits: 1 } },
      { cost: null },
      { cost: { clicks: 1, credits: 1, ignored: true } },
    ]) {
      const card = cloneSerializable(derek);
      Object.assign(card.engine.corpTrashInstalledRunnerSource, patch);
      expect(() => assertCardSpecContract(card)).toThrow(
        CardSpecValidationError,
      );
    }
  });
});
