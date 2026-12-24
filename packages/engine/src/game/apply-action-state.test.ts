import { RandomPurposeCode } from "@netgrid/shared";
import type { GameEvent } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { cloneGameStateForAction } from "./apply-action-state";
import { createGame } from "./create-game";

describe("apply action state clone", () => {
  it("does not mutate the original state and preserves stateVersion", () => {
    const state = createGame({
      seed: "arch-62-apply-action-state",
      setupMode: "completed",
    });
    const before = JSON.stringify(state);

    const clone = cloneGameStateForAction(state);

    expect(JSON.stringify(state)).toBe(before);
    expect(clone).toEqual(state);
    expect(clone).not.toBe(state);
    expect(clone.stateVersion).toBe(state.stateVersion);
    // Mutation on the isolated action state must never change its source.
    const top = clone.corp.hq[0];
    if (!top) throw new Error("Missing HQ card in clone fixture.");
    clone.corp.hq.shift();
    clone.corp.credits += 1;
    clone.stateVersion += 1;
    expect(clone.corp.hq).not.toContain(top);
    expect(JSON.stringify(state)).toBe(before);
  });

  it("keeps EventLog as a new array with existing event object references", () => {
    const state = createGame({
      seed: "arch-62-apply-action-state-eventlog",
      setupMode: "completed",
    });
    const event = state.eventLog[0] as GameEvent;

    const clone = cloneGameStateForAction(state);

    expect(clone.eventLog).toEqual(state.eventLog);
    expect(clone.eventLog).not.toBe(state.eventLog);
    expect(clone.eventLog[0]).toBe(event);
  });

  it("deep clones non-event runtime fields including randomDrawRecords", () => {
    const state = createGame({
      seed: "arch-62-apply-action-state-random",
      setupMode: "completed",
    });
    const counter = state.randomCounter++;
    state.randomDrawRecords.push({
      counter,
      purpose: [RandomPurposeCode.StackSearchShuffle, state.stateVersion],
      value: 0.3,
    });

    const clone = cloneGameStateForAction(state);

    expect(clone.randomDrawRecords).toEqual(state.randomDrawRecords);
    expect(clone.randomDrawRecords).not.toBe(state.randomDrawRecords);
    const recordIndex = state.randomDrawRecords.length - 1;
    expect(clone.randomDrawRecords[recordIndex]).not.toBe(
      state.randomDrawRecords[recordIndex],
    );
    expect(clone.randomDrawRecords[recordIndex]!.purpose).not.toBe(
      state.randomDrawRecords[recordIndex]!.purpose,
    );
    clone.randomDrawRecords[recordIndex]!.counter = 99;
    expect(state.randomDrawRecords[recordIndex]!.counter).toBe(counter);
  });
});
