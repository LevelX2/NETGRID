import type { LegalAction } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { mergeEncounterLegalActionPayload } from "./encounter-legal-action-payload";

function continueRunAction(): LegalAction {
  return {
    actionId: "continue_run.1",
    type: "continue_run",
    label: "Continue",
    side: "runner",
    source: "game_rule",
    timingPoint: "run.encounter_ice",
    costs: [],
    targetRequirements: [],
    visibility: "private_to_actor",
    expiresAtStateVersion: 1,
  };
}

describe("encounter legal-action payload", () => {
  it("does not mutate the old payload or patch and preserves explicit primitive values", () => {
    const original = { retained: 7, replaced: true };
    const action = continueRunAction();
    action.payload = original;
    const patch = { replaced: false, zero: 0, empty: "" };
    mergeEncounterLegalActionPayload(action, patch);
    expect(action.payload).not.toBe(original);
    expect(original).toEqual({ retained: 7, replaced: true });
    expect(patch).toEqual({ replaced: false, zero: 0, empty: "" });
    expect(action.payload).toEqual({
      retained: 7,
      replaced: false,
      zero: 0,
      empty: "",
    });
  });

  it("accepts absent actions and copies existing payloads even with empty additions", () => {
    expect(
      mergeEncounterLegalActionPayload(undefined, { zero: 0 }),
    ).toBeUndefined();
    const original = { retained: 7 };
    const action = continueRunAction();
    action.payload = original;
    mergeEncounterLegalActionPayload(action, {});
    expect(action.payload).toEqual(original);
    expect(action.payload).not.toBe(original);
    const empty = continueRunAction();
    mergeEncounterLegalActionPayload(empty, {});
    expect(empty.payload).toEqual({});
  });
});
