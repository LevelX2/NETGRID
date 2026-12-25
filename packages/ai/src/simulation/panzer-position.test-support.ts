import { expect } from "vitest";
import { buildEngineDeck } from "@netgrid/decks";
import {
  applyAction,
  createGame,
  getPlayerView,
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

// The nine captured pre-public-reference steals below are the only commands
// whose identifier needs migration in these prefixes. Keep the captures
// unchanged, and authorize each replacement against its actual native access.
const historicalSteals: Readonly<Record<string, {
  cardId: string;
  definitionId: number;
  server: "hq" | "rd";
}>> = {
  "panzer-1213-14:184": { cardId: "c2l2", definitionId: 418, server: "rd" },
  "panzer-1213-14:198": { cardId: "c2if", definitionId: 406, server: "rd" },
  "panzer-1213-14:201": { cardId: "c2ie", definitionId: 406, server: "rd" },
  "panzer-1213-23:15": { cardId: "c2if", definitionId: 406, server: "hq" },
  "panzer-1213-23:20": { cardId: "c2ie", definitionId: 406, server: "hq" },
  "panzer-1213-23:69": { cardId: "c1h", definitionId: 6, server: "rd" },
  "panzer-1213-33:24": { cardId: "c2l2", definitionId: 418, server: "rd" },
  "panzer-1213-33:36": { cardId: "c2id", definitionId: 406, server: "rd" },
  "panzer-1213-33:39": { cardId: "c1h", definitionId: 6, server: "rd" },
};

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
    const steal = historicalSteals[`${prefix.seed}:${state.stateVersion}`];
    let currentActionId = actionId;
    if (steal) {
      expect(actionId).toBe(`rt.${steal.cardId}`);
      expect(side).toBe("runner");
      expect(selectedChoices).toBeUndefined();
      expect(state.activeSide).toBe("runner");
      expect(state.timingPoint).toBe("access.resolve_card");
      expect(state.run).toMatchObject({
        phase: "access",
        attackedServerId: steal.server,
        accessedCardId: steal.cardId,
      });
      const breach = state.run?.breach;
      expect(breach?.queue[breach.currentIndex]).toMatchObject({
        cardInstanceId: steal.cardId,
        serverId: steal.server,
        zone: steal.server,
        status: "accessed",
      });
      expect(state.cardInstances[steal.cardId]).toMatchObject({
        owner: "corp",
        definitionId: steal.definitionId,
        zone: { side: "corp", zone: steal.server },
      });
      const offers = getPlayerView(state, side).legalActions.filter(
        (offer) => offer.type === "steal_agenda" &&
          offer.source === "current-access",
      );
      expect(offers).toHaveLength(1);
      expect(offers[0]).toMatchObject({
        actionId: "rt.current-access",
        side: "runner",
        timingPoint: "access.resolve_card",
        expiresAtStateVersion: state.stateVersion,
        costs: [],
        targetRequirements: [],
      });
      expect(offers[0]?.choiceRequirements).toBeUndefined();
      expect(JSON.stringify(offers[0])).not.toContain(`"${steal.cardId}"`);
      currentActionId = offers[0]!.actionId;
    }
    const result = applyAction(state, {
      matchId: state.matchId,
      side,
      actionId: currentActionId,
      clientKnownStateVersion: state.stateVersion,
      idempotencyKey: "ai-sim-" + state.stateVersion,
      ...(selectedChoices ? { selectedChoices } : {}),
    });
    if (!result.ok) throw Error(JSON.stringify(result.error));
    state = result.state;
    if (steal) {
      expect(state.runner.scoreArea).toContain(steal.cardId);
      expect(state.cardInstances[steal.cardId]?.definitionId).toBe(steal.definitionId);
    }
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
