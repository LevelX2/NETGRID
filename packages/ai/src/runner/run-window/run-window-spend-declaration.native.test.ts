import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  getPlayerView,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import type { AiDecision, GameState } from "@netgrid/shared";

import {
  apply,
  applyChoice,
  onrV1Game,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpIceForTest,
  addRezzedCorpRootForTest,
} from "../../../../engine/src/test-fixtures/index-test-helpers";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

afterEach(resetResidentPlanPortfolioMemory);

function runnerInput(state: GameState) {
  const counts = new Map<number, number>();
  for (const card of Object.values(state.cardInstances))
    if (card.owner === "runner" && card.instanceId !== state.runner.identity)
      counts.set(card.definitionId, (counts.get(card.definitionId) ?? 0) + 1);
  return buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    eventTail: state.eventLog,
    ownDeckSnapshot: {
      deckSnapshotId: "run-spend-declaration-native",
      side: "runner",
      cards: [...counts].map(([cardId, quantity]) => ({ cardId, quantity })),
    },
  });
}

function executeRunner(state: GameState, decision: AiDecision) {
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.state;
}

it.each([0, 1])(
  "answers the rezzed fortress with the actual %i-credit route and completes the run",
  (cost) => {
    const initial = toRunnerTurn(onrV1Game(`spend-declaration-${cost}`));
    const fortress = addRezzedCorpRootForTest(initial, 124, "r1", "fortress");
    initial.cardInstances[fortress]!.rezzed = false;
    initial.cardInstances[fortress]!.faceup = false;
    const agenda = addRezzedCorpRootForTest(initial, 588, "r1", "agenda");
    initial.cardInstances[agenda]!.rezzed = false;
    initial.cardInstances[agenda]!.faceup = false;
    if (cost > 0) addRezzedCorpIceForTest(initial, 90, "r1", "tax");
    initial.runner.credits = 8;
    initial.corp.credits = 12;

    // Control the target but retain the KI's actual run-start root and invocation.
    const startInput = runnerInput(initial);
    startInput.legalActions = startInput.legalActions.filter(
      (action) =>
        action.type === "start_run" && action.payload?.serverId === "r1",
    );
    expect(startInput.legalActions).toHaveLength(1);
    const start = chooseAiAction(startInput);
    const root = start.decisionDebug?.planFirstDecision?.rootPlanInstanceId;
    expect(root).toBeTruthy();
    let state = executeRunner(initial, start);
    state = applyChoice(state, "corp", `obfuscated_rez_${fortress}`);
    expect(state.cardInstances[fortress]?.rezzed).toBe(true);
    const input = runnerInput(state);
    const choice = input.playerView.pendingChoice!;
    expect(choice.options.map(({ value }) => value)).toEqual([
      0, 1, 2, 3, 4, 5, 6, 7, 8,
    ]);
    const foreign = structuredClone(input);
    foreign.playerView.pendingChoice!.source += ":foreign";
    expect(() => chooseAiAction(foreign)).toThrow("step_target_mismatch");
    const decision = chooseAiAction(input);
    expect(decision.selectedChoices).toEqual({
      choiceId: choice.choiceId,
      selectedOptionIds: [`spend_${cost}`],
    });
    expect(decision.actionId).toBe(input.legalActions[0]!.actionId);
    const plan = decision.decisionDebug?.planFirstDecision;
    expect(plan?.rootPlanInstanceId).toBe(root);
    expect(plan?.route).toMatchObject({
      actionId: decision.actionId,
      stateVersion: state.stateVersion,
    });
    expect(plan?.selectedStep?.planInstanceId).toBe(
      plan?.leafExecutorInstanceId,
    );
    state = executeRunner(state, decision);
    expect(state.run?.runCreditSpendCap).toMatchObject({
      announcedSpendCap: cost,
      spentDuringRun: 0,
    });
    expect(getPlayerView(state, "corp").pendingChoice).toBeUndefined();
    expect(getPlayerView(state, "runner").pendingChoice).toBeUndefined();

    for (let step = 0; step < 12 && state.run; step++) {
      if (state.activeSide === "corp")
        state = apply(state, "corp", (action) => action.type === "decline_rez");
      else state = executeRunner(state, chooseAiAction(runnerInput(state)));
    }
    expect(state.run).toBeUndefined();
    expect(state.runner.scoreArea).toContain(agenda);
    expect(state.runner.credits).toBe(8 - cost);
    expect(
      replayEvents(initial, state.eventLog.slice(initial.eventLog.length)),
    ).toMatchObject({
      ok: true,
      actualFinalStateHash: hashState(state),
    });
  },
);
