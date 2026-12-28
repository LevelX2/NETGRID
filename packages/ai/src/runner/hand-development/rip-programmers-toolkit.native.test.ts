import { applyNativeAuditAction } from "../../test-fixtures/runner-plan-audit.test-support";
import { expectControlledRemoteRun } from "./controlled-remote-run.test-support";
import { expect, it } from "vitest";
import {
  toolkitFixture,
  toolkitRunnerDeck,
} from "../../../../../tests/cards/programmers-toolkit/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { installedBreakerStrengthDevelopments } from "./installed-breaker-strength-development";

const choose = (f: ReturnType<typeof toolkitFixture>) => {
  const input = buildAiDecisionInput(f.state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: "toolkit-native",
      side: "runner",
      cards: toolkitRunnerDeck,
    },
  });
  const result = chooseAiAction(input);
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return {
    input,
    action: input.legalActions.find((a) => a.actionId === result.actionId)!,
  };
};

it("chooses the free toolkit activation over the normal paid RIP removal", () => {
  const f = toolkitFixture();
  const { input, action } = choose(f);
  expect(action.source).toBe(f.source);
  expect(action.payload).toMatchObject({
    counterType: "rip",
    targetCardId: f.first,
  });
  const alternative = input.legalActions.find(
    (a) =>
      a.payload?.runnerAbility === "remove_icebreaker_rip_counter" &&
      a.payload.cardId === f.first,
  )!;
  expect(alternative.payload).toMatchObject({
    counterType: "rip",
    removeCounterAmount: 1,
  });
  expect(alternative.costs).toEqual([{ clicks: 1, credits: 1 }]);
  const applied = applyNativeAuditAction(f.state, action);
  const paid = applyNativeAuditAction(f.state, alternative);
  expect(applied.runner.credits).toBe(f.state.runner.credits);
  expect(applied.runner.credits - paid.runner.credits).toBe(1);
  expect(applied.cardInstances[f.first]?.counters?.rip).toBe(1);
  expect(paid.cardInstances[f.first]?.counters?.rip).toBe(1);
  expect(applied.runner.clicks).toBe(f.state.runner.clicks - 1);
  expect(paid.runner.clicks).toBe(applied.runner.clicks);
});

it("targets the only same-title breaker that can win through Padlock", () => {
  const f = toolkitFixture({ pressure: true, autoRepair: false });
  const { input, action } = choose(f);
  expect(
    installedBreakerStrengthDevelopments(input).map(
      (signal) => signal.actionIds,
    ),
  ).toEqual([[action.actionId]]);
  expect(action.payload).toMatchObject({
    counterType: "breaker_strength_bonus",
    targetCardId: f.first,
  });
  const second = input.legalActions.find(
    (a) => a.source === f.source && a.payload?.targetCardId === f.second,
  )!;
  for (const [offer, wins] of [
    [action, true],
    [second, false],
  ] as const) {
    const next = applyNativeAuditAction(f.state, offer);
    expect(next.runner.credits).toBe(1);
    expectControlledRemoteRun(next, f.agenda!, wins);
  }
});
