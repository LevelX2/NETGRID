import type { AiDecisionInput } from "@netgrid/shared";
import { describe, expect, it, vi } from "vitest";

import {
  decisionDerivedValue,
  withDecisionDerivedCache,
} from "./decision-derived-cache";

describe("decision-derived cache", () => {
  it("reuses a derived value only inside the active decision generation", () => {
    // Cache-key collisions must not transfer derived observations from a
    // different match/input inside the same decision generation.
    const input = { matchId: "test-current-match" } as AiDecisionInput;
    const foreign = { matchId: "test-foreign-match" } as AiDecisionInput;
    const key = Symbol("derived");
    const create = vi.fn(() => ({ matchId: input.matchId }));
    const createForeign = vi.fn(() => ({ matchId: foreign.matchId }));

    const firstScope = withDecisionDerivedCache(() => ({
      first: decisionDerivedValue(input, key, create),
      other: decisionDerivedValue(foreign, key, createForeign),
      repeated: decisionDerivedValue(input, key, create),
    }));
    const secondScope = withDecisionDerivedCache(() =>
      decisionDerivedValue(input, key, create),
    );

    expect(firstScope.repeated).toBe(firstScope.first);
    expect(firstScope.first.matchId).toBe(input.matchId);
    expect(firstScope.other.matchId).toBe(foreign.matchId);
    expect(firstScope.other).not.toBe(firstScope.first);
    expect(secondScope).not.toBe(firstScope.first);
    expect(create).toHaveBeenCalledTimes(2);
    expect(createForeign).toHaveBeenCalledTimes(1);
  });

  it("does not retain a failed decision generation", () => {
    const input = {} as AiDecisionInput;
    const key = Symbol("derived");
    const create = vi.fn(() => ({ generationValue: create.mock.calls.length }));

    expect(() =>
      withDecisionDerivedCache(() => {
        decisionDerivedValue(input, key, create);
        throw new Error("expected");
      }),
    ).toThrow("expected");
    const fresh = decisionDerivedValue(input, key, create);

    expect(fresh.generationValue).toBe(2);
    expect(create).toHaveBeenCalledTimes(2);
  });

  it("shares the generation with nested synchronous decision work", () => {
    const input = {} as AiDecisionInput;
    const key = Symbol("derived");
    const create = vi.fn(() => ({ generationValue: create.mock.calls.length }));

    const { outer, nested } = withDecisionDerivedCache(() => ({
      outer: decisionDerivedValue(input, key, create),
      nested: withDecisionDerivedCache(() => decisionDerivedValue(input, key, create)),
    }));

    expect(nested).toBe(outer);
    expect(create).toHaveBeenCalledTimes(1);
  });
});
