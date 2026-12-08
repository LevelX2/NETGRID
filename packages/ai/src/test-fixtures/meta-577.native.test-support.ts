import assert from "node:assert/strict";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashGameState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import { expect } from "vitest";
import { chooseAiAction } from "../ai-runtime-public-entrypoints";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { beginCorpDevelopmentTurn } from "../../../engine/src/mechanics/corp-development";
import { buildAiDecisionInput } from "../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import {
  exportAiRuntimeCheckpoint,
  restoreAiRuntimeCheckpoint,
} from "../evaluation/decision-checkpoints/runtime-checkpoint";

const matches = new Set<string>();
const runnerDeck: DeckDefinition = {
  id: "current577-runner",
  name: "Current hand and damage model",
  side: "runner",
  identity: 587,
  cards: [{ id: 366, quantity: 28 }],
};
const corpDeck: DeckDefinition = {
  id: "current577-corp",
  name: "Current damage sources",
  side: "corp",
  identity: 3,
  cards: [
    { id: 551, quantity: 1 },
    { id: 514, quantity: 2 },
    { id: 448, quantity: 1 },
    { id: 473, quantity: 1 },
    { id: 588, quantity: 20 },
  ],
};
export function release577Fixtures() {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
}
export function native577Step(
  state: GameState,
  action: LegalAction,
  choices?: PlayerAction["selectedChoices"],
) {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(choices ? { selectedChoices: choices } : {}),
  });
  if (!result.ok) throw Error(JSON.stringify(result.error));
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return result.state;
}
export function replay577(before: GameState, after: GameState) {
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(hashGameState(result.state)).toBe(hashGameState(after));
}
function initial577(name: string, grip: number, tags: number) {
  let state = createGameAfterSetup({
    matchId: name,
    seed: "current577-native",
    runnerDeck,
    corpDeck,
  });
  releaseAiMatchRuntime(name);
  matches.add(name);
  const draw = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  );
  assert.ok(draw);
  state = native577Step(state, draw);
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withRunnerGripSize(0)
    .withRunnerCredits(1)
    .withRunnerTags(tags)
    .withRezzedCorpIceOnServer("hq", 448)
    .withRezzedCorpIceOnServer("rd", 473);
  for (let i = 0; i < grip; i++) {
    const id = state.runner.stack.shift();
    assert.ok(id);
    state.runner.grip.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "grip" },
      faceup: false,
      rezzed: false,
    });
  }
  return state;
}
export function counterBuffer577(handSize: number, tags: number) {
  let state = initial577(
    `current577-buffer-${handSize}-${tags}`,
    handSize + 4,
    tags - 1,
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(6)
    .withCorpCardInHq(514);
  state.cardInstances[state.runner.identity]!.counters = {
    trace_tag_counter: 1,
  };
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  const initial = state;
  const damage = getLegalActions(state, "corp").find(
    (a) =>
      a.type === "play_operation" &&
      state.cardInstances[a.source!]!.definitionId === 514,
  );
  assert.ok(damage);
  state = native577Step(state, damage);
  expect(state.runner.grip).toHaveLength(handSize);
  const end = getLegalActions(state, "corp").find((a) => a.type === "end_turn");
  assert.ok(end);
  state = native577Step(state, end);
  expect(getPlayerView(state, "runner").own).toMatchObject({
    credits: 1,
    clicks: 4,
    tags,
  });
  replay577(initial, state);
  return state;
}
export function schlaghund577(tags: number) {
  const state = initial577(`current577-schlaghund-${tags}`, 12, tags);
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(3)
    .withCorpRemoteRoot("r1", 551, 0, { faceup: true, rezzed: true });
  beginCorpDevelopmentTurn(state);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return state;
}
export function decision577(state: GameState, restored = false) {
  const hash = hashGameState(state);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner",
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
  expect(hashGameState(state)).toBe(hash);
  const before = structuredClone(input);
  let decision = chooseAiAction(input);
  if (restored) {
    const checkpoint = exportAiRuntimeCheckpoint(input, runnerDeck.id);
    releaseAiMatchRuntime(state.matchId);
    restoreAiRuntimeCheckpoint(input, runnerDeck.id, checkpoint);
    decision = chooseAiAction(input);
  }
  expect(input).toEqual(before);
  expect(decision).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  const action = getLegalActions(state, "runner").find(
    (a) => a.actionId === decision.actionId,
  );
  assert.ok(action);
  expect(decision.decisionDebug?.planFirstDecision?.route).toMatchObject({
    actionId: action.actionId,
    stateVersion: state.stateVersion,
  });
  expect(
    decision.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
  ).toBe("runner.defense_and_recovery");
  return { input, decision, action };
}
