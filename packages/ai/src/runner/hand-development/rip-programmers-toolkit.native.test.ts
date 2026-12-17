import {
  applyAction,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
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
  expect(chooseAiAction(input).actionId).toBe(result.actionId);
  return {
    input,
    action: input.legalActions.find((a) => a.actionId === result.actionId)!,
  };
};

const execute = (
  state: ReturnType<typeof toolkitFixture>["state"],
  actionId: string,
) => {
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "toolkit-native-" + actionId,
  });
  if (!applied.ok) throw Error(applied.error.message);
  return applied.state;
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
    (a) => a.payload?.runnerAbility === "remove_icebreaker_rip_counter",
  )!;
  const applied = execute(f.state, action.actionId);
  const paid = execute(f.state, alternative.actionId);
  expect(applied.runner.credits - paid.runner.credits).toBe(1);
  expect(applied.cardInstances[f.first]?.counters?.rip).toBe(1);
  expect(paid.cardInstances[f.first]?.counters?.rip).toBe(1);
  expect(applied.runner.clicks).toBe(paid.runner.clicks);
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
  for (const [id, wins] of [
    [action.actionId, true],
    [second.actionId, false],
  ] as const) {
    let next = execute(f.state, id);
    expect(next.runner.credits).toBe(1);
    const run = getLegalActions(next, "runner").find(
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    )!;
    next = execute(next, run.actionId);
    for (let i = 0; i < 10 && next.run && !next.winner; i++) {
      const legal = getLegalActions(next, "runner");
      const action = [
        "break_subroutine",
        "steal_agenda",
        "access_card",
        "decline_trash",
        "continue_run",
      ]
        .map((type) => legal.find((a) => a.type === type))
        .find(Boolean)!;
      next = execute(next, action.actionId);
    }
    expect(next.winner).toBe(wins ? "runner" : null);
    expect(next.runner.scoreArea.includes(f.agenda!)).toBe(wins);
    expect(
      replayEvents(f.state, next.eventLog.slice(f.state.eventLog.length))
        .actualFinalStateHash,
    ).toBe(hashState(next));
  }
});
