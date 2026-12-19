import { expect } from "vitest";
import { buildEngineDeck } from "@netgrid/decks";
import {
  applyAction,
  createGame,
  hashState,
  validateGameState,
  replayEvents,
} from "@netgrid/engine";
import type { GameState, PlayerAction, Side } from "@netgrid/shared";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { standardSnapshot } from "./rd-express.test-support";
import { deckSnapshotForSimulation } from "./simulation-config-helpers";

export interface PanzerPrefix {
  seed: string;
  matchId: string;
  actions: [Side, string, PlayerAction["selectedChoices"]?][];
}

const corp = standardSnapshot("standard_corp_trq16_a6_1");
const runner = standardSnapshot("standard_runner_trq07_a5_1");
const corpDeck = buildEngineDeck(corp);
const runnerDeck = buildEngineDeck(runner);

// Native prefixes from 298e4c983 and, for seed 7, 0b6457a9a. Replaying
// commands keeps the position stable even when earlier AI decisions change.
export function panzerPosition(prefix: PanzerPrefix, version: number) {
  let state = createGame({
    seed: prefix.seed,
    matchId: prefix.matchId,
    corpDeck,
    runnerDeck,
    corpDeckMetadata: corp.publicMetadata,
    runnerDeckMetadata: runner.publicMetadata,
    controllers: {
      runner: {
        controllerId: "runner-ai",
        side: "runner",
        type: "ai",
        displayName: "Runner KI",
        difficulty: "normal",
        profileId: "runner-ai-v0.9-normal",
      },
      corp: {
        controllerId: "corp-ai",
        side: "corp",
        type: "ai",
        displayName: "Corp KI",
        difficulty: "normal",
        profileId: "corp-ai-v0.9-normal",
      },
    },
  });
  for (const [side, actionId, selectedChoices] of prefix.actions.slice(
    0,
    version,
  )) {
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "ai-sim-" + state.stateVersion,
      ...(selectedChoices ? { selectedChoices } : {}),
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
  }
  expect(state.stateVersion).toBe(version);
  expect(validateGameState(state).ok).toBe(true);
  expect(state.matchId).toBe(prefix.matchId);
  return state;
}

export function panzerDecision(state: GameState, side: Side = "corp") {
  const input = buildAiDecisionInput(state, side, {
    difficulty: "normal",
    actionNumber: state.stateVersion,
    decisionId: state.matchId + ":" + state.stateVersion + ":" + side,
    profileId: side + "-ai-v0.9-normal",
    ownDeckSnapshot: deckSnapshotForSimulation(
      side === "corp" ? corpDeck : runnerDeck,
      state.deckMetadata?.[side],
    ),
  });
  const decision = chooseAiAction(input);
  const plan = decision.decisionDebug!.planFirstDecision!;
  const action = input.legalActions.find(
    (a) => a.actionId === decision.actionId,
  )!;
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  expect(plan.selectedStep!.planInstanceId).toBe(plan.leafExecutorInstanceId);
  expect(plan.route).toMatchObject({
    planInstanceId: plan.leafExecutorInstanceId,
    stepId: plan.selectedStep!.stepId,
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(decision.selectedChoices
      ? { selectedChoices: decision.selectedChoices }
      : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  const replay = replayEvents(
    state,
    result.state.eventLog.slice(state.eventLog.length),
  );
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(result.state));
  return { input, plan, action, after: result.state };
}
