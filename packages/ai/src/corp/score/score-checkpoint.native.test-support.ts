import { readCompactReplay } from "../../test-fixtures/compact-input.test-support";
import { expect } from "vitest";
import { applyAction, hashGameState, replayEvents } from "@netgrid/engine";
import type { AiDecision, GameState } from "@netgrid/shared";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { corpVisibleBoardCompanion } from "../../evaluation/decision-checkpoints/corp-visible-board-companion.test-support";
import {
  restoreAiRuntimeCheckpoint,
  type AiRuntimeCheckpointV1,
} from "../../evaluation/decision-checkpoints/runtime-checkpoint";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import type { AiDecisionInputWithDeckCapabilities } from "../../runtime/ai-decision-input";

/** Current controlled board: all native offers and quotes are composed after
 * any declared physical mutation. Old input hashes are provenance only. */
export function scoreCheckpoint(
  name: string,
  options?: Parameters<typeof corpVisibleBoardCompanion>[1],
) {
  const saved = readCompactReplay<{
    input: AiDecisionInputWithDeckCapabilities;
    runtime: AiRuntimeCheckpointV1;
  }>(
    new URL(
      `../../../../../data/scenarios/ai-decision-checkpoints/${name}.json`,
      import.meta.url,
    ),
  );
  const position = corpVisibleBoardCompanion(saved.input, options);
  restoreAiRuntimeCheckpoint(
    position.input,
    position.input.ownDeckSnapshot!.deckSnapshotId,
    saved.runtime,
  );
  return position;
}

export function scoreCheckpointDecision(
  input: AiDecisionInputWithDeckCapabilities,
) {
  const decision = chooseAiAction(input);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(action).toBeDefined();
  const plan = decision.decisionDebug!.planFirstDecision!;
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const root = portfolio.instances.find(
    (p) => p.instanceId === plan.rootPlanInstanceId,
  )!;
  const executor = portfolio.instances.find(
    (p) => p.instanceId === plan.leafExecutorInstanceId,
  )!;
  expect(root).toBeDefined();
  expect(executor).toBeDefined();
  expect(plan.leafExecutorInstanceId).toBe(portfolio.executorInstanceId);
  expect(plan.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: input.playerView.stateVersion,
    planInstanceId: executor.instanceId,
  });
  expect(plan.selectedStep?.planInstanceId).toBe(executor.instanceId);
  return { decision, action, plan, portfolio, root, executor };
}

export function applyScoreCheckpointDecision(
  state: GameState,
  decision: AiDecision,
) {
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(decision.actionId).toBeDefined();
  const applied = applyAction(state, {
    matchId: state.matchId,
    side: "corp",
    actionId: decision.actionId!,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!applied.ok) throw Error(applied.error.message);
  return applied.state;
}

export function expectScoreCheckpointReplay(
  initial: GameState,
  final: GameState,
) {
  const replay = replayEvents(
    initial,
    final.eventLog.slice(initial.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  if (!replay.ok) throw Error("Current score continuation replay failed");
  expect(hashGameState(replay.state)).toBe(hashGameState(final));
}
