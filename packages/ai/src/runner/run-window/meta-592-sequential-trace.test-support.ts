import assert from "node:assert/strict";
import { expect } from "vitest";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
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
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";

const matches = new Set<string>();
const runnerDeck: DeckDefinition = {
  id: "current-pocket-trace-runner",
  name: "Controlled trace support",
  side: "runner",
  identity: 587,
  cards: [
    { id: 191, quantity: 1 },
    { id: 283, quantity: 1 },
    { id: 223, quantity: 6 },
    { id: 388, quantity: 6 },
    { id: 320, quantity: 6 },
  ],
};
const corpDeck: DeckDefinition = {
  id: "current-pocket-trace-corp",
  name: "Controlled Pocket traces",
  side: "corp",
  identity: 3,
  cards: [
    { id: 472, quantity: 1 },
    { id: 588, quantity: 15 },
    { id: 589, quantity: 1 },
  ],
};

export function releaseSequentialTraceFixtures() {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
}

export function nativeTraceStep(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok)
    throw new Error(
      JSON.stringify({
        timing: state.timingPoint,
        type: action.type,
        error: result.error,
      }),
    );
  expect(validateGameState(result.state)).toEqual({ ok: true, errors: [] });
  return result.state;
}

/** Current Engine construction; no saved GameState or historical runtime. */
export function sequentialTraceFixture(credits: number, extraHqIce: boolean) {
  const seed = extraHqIce
    ? "pocket-trace-layout-variant"
    : "pocket-trace-current";
  let state = createGameAfterSetup({
    matchId: `${seed}-${credits}`,
    seed,
    runnerDeck,
    corpDeck,
  });
  releaseAiMatchRuntime(state.matchId);
  matches.add(state.matchId);
  const draw = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  );
  assert.ok(draw, `Expected native opening draw at ${state.timingPoint}`);
  state = nativeTraceStep(state, draw);
  const builder = RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCredits(0)
    .withRunnerCredits(30)
    .withRezzedCorpIceOnServer("rd", 472)
    .withRunnerProgramInstalled(283)
    .withRunnerResourceInstalled(191);
  if (extraHqIce) builder.withCorpIceOnServer("hq", 589);
  const pocket = state.corp.servers.find((s) => s.id === "rd")!.ice[0]!;
  const chiba = state.runner.rig.resources.find(
    (id) => state.cardInstances[id]?.definitionId === 191,
  )!;
  state.cardInstances[chiba]!.faceup = false;
  const quiet = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]?.definitionId === 283,
  )!;
  state.cardInstances[quiet]!.counters = { bit: 2 };
  state.runner.memoryUsed = runnerInstalledProgramMemoryCost(
    state.cardInstances[quiet],
    CARD_DEFINITIONS_BY_ID[283]!,
  );
  // All authored installations precede this turn. Further turn changes are native.
  beginCorpDevelopmentTurn(state);
  const end = getLegalActions(state, "corp").find((a) => a.type === "end_turn");
  assert.ok(end);
  state = nativeTraceStep(state, end);
  expect(state.timingPoint).toBe("runner_action.main");
  return {
    state,
    pocket,
    chiba,
    quiet,
    ownDeckSnapshot: {
      deckSnapshotId: runnerDeck.id,
      side: "runner" as const,
      cards: runnerDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  };
}
