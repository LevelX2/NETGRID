import { describe, expect, it } from "vitest";
import {
  assertCardSpecContract,
  CardSpecValidationError,
  finalizeCardSpec,
} from "../card-spec-validation";
import { cardSpec as charity } from "../specs/repeat-intrusion-patterns/rip_r021_charity-work.card-spec";
import { cardSectionFingerprints } from "../fingerprints";
import { projectEngineCard } from "../projections";
import { projectCardSpecImplementation } from "./card-spec-engine-projections";
import { stateDependentCreditEffect } from "./state-dependent-credit";

function cloneSerializable<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

describe("closed state-dependent credit rules", () => {
  it("projects Charity Work's printed inclusive two-credit threshold and both gains", () => {
    const spec = finalizeCardSpec(charity);
    const engine = projectEngineCard(spec, cardSectionFingerprints(spec));
    const implementation = projectCardSpecImplementation(engine, spec);
    expect(engine.engine.characteristics.playCost).toEqual({ kind: "fixed", credits: 0 });
    expect(implementation.abilities?.[0]?.effects).toEqual([
      expect.objectContaining({
        kind: "gain_credits",
        recipient: "controller",
        amount: 2,
        condition: {
          kind: "controller_credits_at_most",
          maximumCredits: 2,
          amountIfMet: 6,
        },
        visibility: "public",
      }),
    ]);
  });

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
          const finalized = finalizeCardSpec(spec);
          const implementation = projectCardSpecImplementation(
            projectEngineCard(finalized, cardSectionFingerprints(finalized)),
            finalized,
          );
          expect(
            stateDependentCreditEffect(implementation.abilities?.[0]?.effects?.[0]),
          ).toMatchObject({
            kind: "gain_credits",
            recipient: "controller",
            amount,
            condition: { kind: "controller_credits_at_most", maximumCredits, amountIfMet },
            visibility: "public",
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
