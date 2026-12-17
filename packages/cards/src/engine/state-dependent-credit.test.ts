import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
} from "../card-spec-validation";
import { cardSpec as charity } from "../specs/repeat-intrusion-patterns/rip_r021_charity-work.card-spec";
import { stateDependentCreditEffect } from "./state-dependent-credit";

function cloneSerializable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

describe("closed state-dependent credit rules", () => {
  it("retains independent inclusive thresholds and both branch amounts, including zero", () => {
    for (const maximumCredits of [0, 2, 5])
      for (const amountIfMet of [0, 4, 8])
        for (const amount of [0, 2, 3]) {
          const spec = cloneSerializable(charity);
          Object.assign(spec.engine.abilities[0]!.effects[0]!, {
            amount,
            condition: {
              kind: "controller_credits_at_most",
              maximumCredits,
              amountIfMet,
            },
          });
          expect(() => assertCardSpecContract(spec)).not.toThrow();
          expect(
            stateDependentCreditEffect(spec.engine.abilities[0]!.effects[0]!),
          ).toMatchObject({
            amount,
            condition: { maximumCredits, amountIfMet },
          });
        }
  });

  it("rejects malformed or unknown formulas at the canonical boundary", () => {
    for (const patch of [
      { amount: -1 },
      { amount: 0.5 },
      { visibility: "private_to_side" },
      { ignored: true },
      {
        condition: {
          kind: "controller_credits_at_most",
          maximumCredits: -1,
          amountIfMet: 6,
        },
      },
      {
        condition: {
          kind: "controller_credits_at_most",
          maximumCredits: 2,
          amountIfMet: 1.5,
        },
      },
      {
        condition: {
          kind: "controller_credits_at_most",
          maximumCredits: 2,
          amountIfMet: 6,
          ignored: true,
        },
      },
      {
        condition: {
          kind: "opponent_credits_at_most",
          maximumCredits: 2,
          amountIfMet: 6,
        },
      },
    ]) {
      const spec = cloneSerializable(charity);
      Object.assign(spec.engine.abilities[0]!.effects[0]!, patch);
      expect(() => assertCardSpecContract(spec)).toThrow(
        CardSpecValidationError,
      );
    }
  });
});
