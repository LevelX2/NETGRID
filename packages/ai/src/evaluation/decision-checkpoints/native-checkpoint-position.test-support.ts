import {
  applyAction,
  getLegalActions,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type { AiDecision, GameState, Side } from "@netgrid/shared";
import { expect } from "vitest";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  residentPlanPortfolioSnapshot,
  resetResidentPlanPortfolioMemory,
} from "../../plans/resident-plan-portfolio-memory";
import {
  buildAiDecisionInput,
  type AiDecisionInputWithDeckCapabilities,
} from "../../runtime/ai-decision-input";
import type { AiDecisionCheckpointV1 } from "./checkpoint-types";
import { restoreAiRuntimeCheckpoint } from "./runtime-checkpoint";

/** A current native position. Saved output IDs and expectation strings are
 * provenance; physical controls are applied before all Engine offers/quotes. */
export function nativeCheckpointPosition(
  source: unknown,
  modify?: (state: GameState) => void,
) {
  const checkpoint = structuredClone(source) as AiDecisionCheckpointV1;
  const state = checkpoint.engine.testOnlyGameState;
  state.eventLog = structuredClone(checkpoint.engine.eventPrefix);
  modify?.(state);
  resetResidentPlanPortfolioMemory();
  const input = checkpointInput(state, checkpoint);
  restoreAiRuntimeCheckpoint(
    input,
    checkpoint.deckSnapshot.deckSnapshotId,
    checkpoint.runtime,
  );
  return { state, input, checkpoint };
}
export function checkpointInput(
  state: GameState,
  checkpoint: AiDecisionCheckpointV1,
) {
  const valid = validateGameState(state);
  expect(valid.ok, JSON.stringify(valid.errors)).toBe(true);
  return buildAiDecisionInput(state, checkpoint.actor, {
    ownDeckSnapshot: checkpoint.deckSnapshot,
    difficulty: checkpoint.difficulty,
    profileId: checkpoint.profileId,
    eventTail: state.eventLog,
  });
}
export function currentNativeDecision(
  input: AiDecisionInputWithDeckCapabilities,
) {
  const before = structuredClone(input);
  const decision = chooseAiAction(input);
  expect(input).toEqual(before);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  expect(action.expiresAtStateVersion).toBe(input.playerView.stateVersion);
  const plan = decision.decisionDebug!.planFirstDecision!;
  expect(plan).toBeDefined();
  const portfolio = residentPlanPortfolioSnapshot(input);
  const root = portfolio?.instances.find(
    (p) => p.instanceId === plan.rootPlanInstanceId,
  );
  const executor = portfolio?.instances.find(
    (p) => p.instanceId === plan.leafExecutorInstanceId,
  );
  if (plan.lane === "plan") {
    expect(root).toBeDefined();
    expect(executor).toBeDefined();
    expect(portfolio!.executorInstanceId).toBe(executor!.instanceId);
    expect(plan.route).toMatchObject({
      actionId: action.actionId,
      stateVersion: input.playerView.stateVersion,
      planInstanceId: executor!.instanceId,
    });
    expect(plan.selectedStep?.planInstanceId).toBe(executor!.instanceId);
  } else {
    expect(plan.lane).toBe("engine_window");
    expect(plan.engineWindowAction).toMatchObject({
      actionId: action.actionId,
      actionType: action.type,
    });
    expect(plan.executionOrigin?.stateVersion).toBe(
      input.playerView.stateVersion,
    );
  }
  return { decision, action, plan, portfolio, root, executor };
}
export function applyNativeDecision(
  state: GameState,
  side: Side,
  decision: AiDecision,
) {
  const action = getLegalActions(state, side).find(
    (a) => a.actionId === decision.actionId,
  );
  expect(action).toBeDefined();
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action!.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  return result.state;
}
export function expectNativeReplay(initial: GameState, final: GameState) {
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok, JSON.stringify(replay.errors)).toBe(true);
  if (!replay.ok) throw Error("Native checkpoint replay failed");
  expect(hashGameState(replay.state)).toBe(hashGameState(final));
}
