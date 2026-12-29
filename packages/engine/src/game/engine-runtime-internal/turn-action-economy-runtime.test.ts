import type { GameState } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import {
  addTurnBoundExtraActionGrant,
  applyRunnerForgoNextAction,
  consumeRunnerFutureActionDebt,
} from "./turn-action-economy-runtime";

function state(clicks: number): GameState {
  return {
    rulesFormatId: "unlimited",
    rulesFormatRevision: "classic-2026-12-06",
    runner: {
      clicks,
      rig: { programs: [], hardware: [], resources: [] },
    },
    corp: {},
    cardInstances: {},
    runnerTurnFlags: {
      runnerActionOrdinal: 0,
      runLockActionsPending: 6,
      forgoNextActionsPending: 0,
    },
  } as unknown as GameState;
}

describe("runner action-capacity consumption", () => {
  it.each(["immediate", "pending"])(
    "retires the forced grant once when it pays an %s penalty",
    (payment) => {
      const current = state(4);
      current.activeSide = "runner";
      current.phase = "runner_action_phase";
      addTurnBoundExtraActionGrant(current, {
        side: "runner",
        sourceCardInstanceId: "viacox",
        sourceDefinitionId: 189,
        restriction: "draw_card",
        forced: true,
      });
      expect(current.runner.clicks).toBe(5);
      if (payment === "immediate") applyRunnerForgoNextAction(current);
      else {
        current.runnerTurnFlags!.forgoNextActionsPending = 1;
        expect(consumeRunnerFutureActionDebt(current)).toBe(1);
      }
      expect(current.runner.clicks).toBe(4);
      expect(current.actionEconomy?.grants ?? []).toHaveLength(0);
      expect(current.runnerTurnFlags).toMatchObject({
        runnerActionOrdinal: 1,
        runLockActionsPending: 5,
        forgoNextActionsPending: 0,
      });
    },
  );

  it("counts an immediately forgone action against action ordinals and run locks", () => {
    const current = state(3);

    applyRunnerForgoNextAction(current);

    expect(current.runner.clicks).toBe(2);
    expect(current.runnerTurnFlags).toMatchObject({
      runnerActionOrdinal: 1,
      currentRunnerActionOrdinal: 1,
      runLockActionsPending: 5,
    });
  });

  it("retains public sources behind earlier debt and publishes repeated source receipts exactly once", () => {
    const current = state(1);
    current.runnerTurnFlags!.forgoNextActionsPending = 3;
    current.runnerTurnFlags!.futureActionDebtSources = [0, 1].map((index) => ({
      sourceCardInstanceId: "departed-source",
      sourceDefinitionId: 1029,
      amount: 1,
      precedingActions: index + 1,
    }));
    const effects: import("@netgrid/shared").ResolvedGameEffect[] = [];
    expect(consumeRunnerFutureActionDebt(current, effects)).toBe(1);
    expect(effects).toHaveLength(0);
    expect(
      current.runnerTurnFlags!.futureActionDebtSources?.map(
        (cause) => cause.precedingActions,
      ),
    ).toEqual([0, 1]);
    current.runner.clicks = 2;
    expect(consumeRunnerFutureActionDebt(current, effects)).toBe(2);
    expect(effects).toHaveLength(2);
    expect(new Set(effects.map((effect) => effect.effectId)).size).toBe(2);
    for (const effect of effects)
      expect(effect).toMatchObject({
        kind: "lose_actions",
        amount: 1,
        sourceDefinitionId: 1029,
        sourceTitle: "Leech",
      });
    expect(current.runner.clicks).toBe(0);
    expect(current.runnerTurnFlags).toMatchObject({
      forgoNextActionsPending: 0,
      runnerActionOrdinal: 3,
      currentRunnerActionOrdinal: 3,
      runLockActionsPending: 3,
    });
    expect(current.runnerTurnFlags!.futureActionDebtSources).toBeUndefined();
    const paid = structuredClone(current);
    const receipts = structuredClone(effects);
    expect(consumeRunnerFutureActionDebt(current, effects)).toBe(0);
    expect(current).toEqual(paid);
    expect(effects).toEqual(receipts);
  });

  it("counts every consumed future action-debt unit against the same contract", () => {
    const current = state(3);
    current.runnerTurnFlags!.forgoNextActionsPending = 2;

    expect(consumeRunnerFutureActionDebt(current)).toBe(2);

    expect(current.runner.clicks).toBe(1);
    expect(current.runnerTurnFlags).toMatchObject({
      forgoNextActionsPending: 0,
      runnerActionOrdinal: 2,
      currentRunnerActionOrdinal: 2,
      runLockActionsPending: 4,
    });
  });
});
