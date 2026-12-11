import { describe, expect, it } from "vitest";
import type { LegalAction } from "@netgrid/shared";
import { pumpStrengthAmountForAction } from "./encounter-action";

function pumpAction(pumpStrengthAmount?: number): LegalAction {
  return {
    actionId: "pump-matador",
    side: "runner",
    type: "pump_breaker",
    label: "Matador: Stärke +5",
    source: "runner-matador",
    timingPoint: "run.encounter_ice",
    costs: [{ credits: 3 }],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: 1,
    payload: {
      breakerId: "runner-matador",
      ...(pumpStrengthAmount === undefined ? {} : { pumpStrengthAmount }),
    },
  };
}

describe("encounter action binding", () => {
  it.each([5, 1, -1, -5])(
    "uses the exact signed strength adjustment quoted by the Engine (%s)",
    (amount) => {
      expect(pumpStrengthAmountForAction(pumpAction(amount))).toBe(amount);
    },
  );

  it.each([undefined, 0, 0.5, Number.NaN, Infinity])(
    "rejects a missing or invalid Engine pump amount (%s)",
    (amount) => {
      expect(pumpStrengthAmountForAction(pumpAction(amount))).toBeUndefined();
    },
  );
});
