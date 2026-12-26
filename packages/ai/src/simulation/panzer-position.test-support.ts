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

// Captured pre-public-reference access commands need exact migration.
// Keep the captures unchanged and authorize each replacement against its
// actual native access. These are the verified A04 and A05 positions.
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
  "panzer-1213-30:104": { cardId: "c2if", definitionId: 406, server: "rd" },
  "panzer-1213-30:114": { cardId: "c2l3", definitionId: 418, server: "hq" },
  "panzer-1213-30:153": { cardId: "c1i", definitionId: 6, server: "rd" },
  "panzer-1213-7:39": { cardId: "c1j", definitionId: 6, server: "rd" },
  "panzer-1213-7:42": { cardId: "c2l3", definitionId: 418, server: "rd" },
  "panzer-1213-7:72": { cardId: "c2if", definitionId: 406, server: "rd" },
  "panzer-1213-32:14": { cardId: "c2id", definitionId: 406, server: "hq" },
};
const historicalTrashes: Readonly<Record<string, {
  cardId: string;
  definitionId: number;
  server: "hq";
  credits: 1;
}>> = {
  "panzer-1213-23:193:original": { cardId: "c3gd", definitionId: 559, server: "hq", credits: 1 },
  "panzer-1213-27:130": { cardId: "c3ge", definitionId: 559, server: "hq", credits: 1 },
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
    const key = `${prefix.seed}:${state.stateVersion}`;
    const steal = historicalSteals[key];
    // searchPrefix forks prefix23 at version 151 but retains its seed and
    // match ID. Its version 193 is a native credit action, not the original
    // capture's paid trash. Bind that command to its actual recorded branch.
    let trashKey = key;
    if (key === "panzer-1213-23:193") {
      const branch = prefix.actions[151];
      expect(branch?.[0]).toBe("corp");
      expect(branch?.[2]).toBeUndefined();
      switch (branch?.[1]) {
        case "cc.c43_6.rd.c43_6.1":
          trashKey += ":original";
          break;
        case "cb":
          trashKey += ":search";
          break;
        default:
          throw Error("Unrecognized panzer-1213-23 capture branch at version 151");
      }
    }
    const trash = historicalTrashes[trashKey];
    const binding = steal ?? trash;
    const creditsBefore = state.runner.credits;
    const eventCountBefore = state.eventLog.length;
    let currentActionId = actionId;
    if (binding) {
      expect(actionId).toBe(trash ? `rv.${binding.cardId}.${trash.credits}` : `rt.${binding.cardId}`);
      expect(side).toBe("runner");
      expect(selectedChoices).toBeUndefined();
      expect(state.activeSide).toBe("runner");
      expect(state.timingPoint).toBe("access.resolve_card");
      expect(state.run).toMatchObject({
        phase: "access",
        attackedServerId: binding.server,
        accessedCardId: binding.cardId,
      });
      const breach = state.run?.breach;
      expect(breach?.queue[breach.currentIndex]).toMatchObject({
        cardInstanceId: binding.cardId,
        serverId: binding.server,
        zone: binding.server,
        status: "accessed",
      });
      expect(state.cardInstances[binding.cardId]).toMatchObject({
        owner: "corp",
        definitionId: binding.definitionId,
        zone: { side: "corp", zone: binding.server },
      });
      const offers = getPlayerView(state, side).legalActions.filter(
        (offer) => offer.type === (trash ? "trash_accessed_card" : "steal_agenda") &&
          offer.source === "current-access",
      );
      expect(offers).toHaveLength(1);
      expect(offers[0]).toMatchObject({
        actionId: trash ? `rv.current-access.${trash.credits}` : "rt.current-access",
        side: "runner",
        timingPoint: "access.resolve_card",
        expiresAtStateVersion: state.stateVersion,
        costs: trash ? [{ credits: trash.credits }] : [],
        targetRequirements: [],
      });
      expect(offers[0]?.choiceRequirements).toBeUndefined();
      expect(JSON.stringify(offers[0])).not.toContain(`"${binding.cardId}"`);
      if (trash) {
        expect(offers[0]?.payload).toMatchObject({
          accessTrashBaseCost: trash.credits,
          accessTrashCostModifier: 0,
          accessTrashTotalCost: trash.credits,
        });
        expect(state.corp.archives).not.toContain(trash.cardId);
      }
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
    if (trash) {
      expect(state.runner.credits).toBe(creditsBefore - trash.credits);
      expect(state.corp.archives).toContain(trash.cardId);
      expect(state.cardInstances[trash.cardId]).toMatchObject({
        definitionId: trash.definitionId,
        zone: { side: "corp", zone: "archives" },
      });
      expect(state.eventLog.slice(eventCountBefore)).toEqual(expect.arrayContaining([
        expect.objectContaining({ publicPayload: expect.objectContaining({ actionType: "trash_accessed_card" }) }),
      ]));
    }
  }
  expect(state.stateVersion).toBe(version);
  expect(validateGameState(state).ok).toBe(true);
  expect(state.matchId).toBe(prefix.matchId);
  return state;
}

export function panzerDecision(
  state: GameState,
  side: Side = "corp",
  strategy?: import("../plans/corp-decision-observation").ObservedCorpProbe,
) {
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
  const decision = chooseAiAction(input, strategy ? { corpAgendaProbe: { strategy } } : undefined);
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
