import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expect } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashGameState,
  validateGameState,
} from "@netgrid/engine";
import type {
  DeckDefinition,
  GameState,
  LegalAction,
  PlayerAction,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import { runnerInstalledProgramMemoryCost } from "../../../../engine/src/game/install/runner-program-install-memory";
import { beginCorpDevelopmentTurn } from "../../../../engine/src/mechanics/corp-development";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildPlanningStateIdentity } from "../../plans/turn-planning-contracts";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";

const models = JSON.parse(
  readFileSync(
    new URL(
      "../../runtime/test-fixtures/meta590-hand-buffer-current-models.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  testModel: { kind: string };
  funding: { state: GameState; ownDeckSnapshot: AiDeckStrategyDeckSnapshot };
  subtype: { ownDeckSnapshot: AiDeckStrategyDeckSnapshot };
};
const matches = new Set<string>();
function register(state: GameState) {
  releaseAiMatchRuntime(state.matchId);
  matches.add(state.matchId);
}
export function releaseHandBufferFixtures() {
  for (const match of matches) releaseAiMatchRuntime(match);
  matches.clear();
}
export function nativeHandStep(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const command: PlayerAction = {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  };
  const result = applyAction(state, command);
  if (!result.ok)
    throw Error(
      JSON.stringify({
        timing: state.timingPoint,
        type: action.type,
        error: result.error,
      }),
    );
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return { state: result.state, command };
}
export function handBufferInput(
  state: GameState,
  deck: AiDeckStrategyDeckSnapshot,
  target?: "hq" | "rd",
) {
  const hash = hashGameState(state);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: deck,
  });
  if (target) {
    // Isolate this central parent's preparation from unrelated Run selection.
    input.legalActions = input.legalActions.filter(
      (a) => a.type !== "start_run" || a.payload?.serverId === target,
    );
    input.planningStateIdentity = buildPlanningStateIdentity(input);
  }
  expect(hashGameState(state)).toBe(hash);
  return input;
}
export function handBufferDecision(
  state: GameState,
  deck: AiDeckStrategyDeckSnapshot,
  target?: "hq" | "rd",
) {
  const input = handBufferInput(state, deck, target);
  const before = structuredClone(input);
  const decision = chooseAiAction(input);
  expect(input).toEqual(before);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = getLegalActions(state, "runner").find(
    (a) => a.actionId === decision.actionId,
  );
  assert.ok(action, "The chosen head must be a current Engine LegalAction");
  return {
    input,
    decision,
    action,
    portfolio: residentPlanPortfolioSnapshot(input)!,
  };
}
export function fundingHandPosition() {
  expect(models.testModel.kind).toBe("controlled_current_rules_position");
  const state = structuredClone(models.funding.state);
  register(state);
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  expect(state.cardInstances[state.runner.stack[0]!]!.definitionId).toBe(366);
  return { state, deck: models.funding.ownDeckSnapshot };
}

export const subtypeHandCases = [
  { mode: "sentry", next: "wall", server: "rd", role: "breaker_wall", hand: 4 },
  {
    mode: "wall",
    next: "sentry",
    server: "hq",
    role: "breaker_sentry",
    hand: 4,
  },
] as const;

export function subtypeHandPosition(
  testCase: (typeof subtypeHandCases)[number],
) {
  const runnerDeck: DeckDefinition = {
    id: "current-morph-hand-runner",
    name: "Current Morphing Tool hand reserve",
    side: "runner",
    identity: 587,
    cards: models.subtype.ownDeckSnapshot.cards.map((c) => ({
      id: c.cardId,
      quantity: c.quantity,
    })),
  };
  const corpDeck: DeckDefinition = {
    id: "current-morph-hand-corp",
    name: "Controlled central protection",
    side: "corp",
    identity: 3,
    cards: [
      { id: 443, quantity: 1 },
      { id: 450, quantity: 1 },
      { id: 449, quantity: 1 },
      { id: 589, quantity: 6 },
      { id: 588, quantity: 15 },
    ],
  };
  let state = createGameAfterSetup({
    matchId: `current-morph-hand-${testCase.mode}`,
    seed: "current-morph-hand",
    runnerDeck,
    corpDeck,
  });
  register(state);
  const draw = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  );
  assert.ok(draw);
  state = nativeHandStep(state, draw).state;
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withCorpCardInHq(588)
    .withRunnerCredits(20)
    .withCorpCredits(5)
    .withRunnerProgramInstalled(148)
    .withRunnerProgramInstalled(150)
    .withRunnerProgramInstalled(156)
    .withRunnerCardInGrip(138)
    .withRunnerCardInGrip(366)
    .withRunnerCardInGrip(140)
    .withRunnerCardInGrip(158)
    .withRezzedCorpIceOnServer("hq", 443)
    .withCorpIceOnServer("hq", 589)
    .withRezzedCorpIceOnServer("rd", 450)
    .withRezzedCorpIceOnServer("r1", 449);
  // Distinct hidden ICE instances; the general builder reuses one definition.
  for (const serverId of ["rd", "rd", "r1"] as const) {
    const id = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === 589,
    );
    assert.ok(id);
    state.corp.rd = state.corp.rd.filter((candidate) => candidate !== id);
    const server = state.corp.servers.find((s) => s.id === serverId)!;
    if (serverId === "r1") server.ice.unshift(id);
    else server.ice.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "serverIce", serverId },
      faceup: false,
      rezzed: false,
    });
  }
  const morph = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]!.definitionId === 150,
  )!;
  state.cardInstances[morph]!.selectedSubtype = testCase.mode;
  state.runner.memoryUsed = state.runner.rig.programs.reduce(
    (sum, id) =>
      sum +
      runnerInstalledProgramMemoryCost(
        state.cardInstances[id]!,
        CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!,
      ),
    0,
  );
  const neutral = state.runner.stack.find(
    (id) => state.cardInstances[id]!.definitionId === 366,
  );
  assert.ok(neutral);
  state.runner.stack = [
    neutral,
    ...state.runner.stack.filter((id) => id !== neutral),
  ];
  // Authored installations predate the current turn; turn transitions are native.
  beginCorpDevelopmentTurn(state);
  const end = getLegalActions(state, "corp").find((a) => a.type === "end_turn");
  assert.ok(end);
  state = nativeHandStep(state, end).state;
  expect(state.runner.grip).toHaveLength(testCase.hand);
  expect(state.corp.hq.length).toBeGreaterThan(0);
  return {
    state,
    morph,
    deck: {
      deckSnapshotId: runnerDeck.id,
      side: "runner" as const,
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  };
}
