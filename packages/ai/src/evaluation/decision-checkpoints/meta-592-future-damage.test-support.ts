import assert from "node:assert/strict";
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
import { RealEngineFixtureBuilder } from "../real-engine-fixture-builder";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";

const matches = new Set<string>();
const runnerDeck: DeckDefinition = {
  id: "current-future-damage-runner",
  name: "Current restricted full break",
  side: "runner",
  identity: 587,
  cards: [
    { id: 35, quantity: 1 },
    { id: 283, quantity: 1 },
    { id: 247, quantity: 1 },
    { id: 320, quantity: 1 },
    { id: 326, quantity: 1 },
    { id: 366, quantity: 12 },
  ],
};
const corpDeck: DeckDefinition = {
  id: "current-future-damage-corp",
  name: "Current Fatal Attractor and Banpei",
  side: "corp",
  identity: 3,
  cards: [
    { id: 435, quantity: 1 },
    { id: 454, quantity: 1 },
    { id: 411, quantity: 1 },
    { id: 405, quantity: 1 },
    { id: 417, quantity: 1 },
    { id: 588, quantity: 12 },
  ],
};
const snapshot = (deck: DeckDefinition) => ({
  deckSnapshotId: deck.id,
  side: deck.side,
  cards: deck.cards.map((c) => ({ cardId: c.id, quantity: c.quantity })),
});
export const futureRunnerDeck = snapshot(runnerDeck);
export const futureCorpDeck = snapshot(corpDeck);
export function releaseFutureDamageFixtures() {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
}
export function futureNativeStep(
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
export function futureInput(
  state: GameState,
  side: "runner" | "corp" = "runner",
) {
  const hash = hashGameState(state);
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: side === "runner" ? futureRunnerDeck : futureCorpDeck,
  });
  expect(hashGameState(state)).toBe(hash);
  return input;
}
export function futureDecision(
  state: GameState,
  side: "runner" | "corp" = "runner",
) {
  const input = futureInput(state, side),
    before = structuredClone(input),
    decision = chooseAiAction(input);
  expect(input).toEqual(before);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = getLegalActions(state, side).find(
    (a) => a.actionId === decision.actionId,
  );
  assert.ok(action, "The decision must select a current Engine LegalAction");
  return {
    input,
    decision,
    action,
    portfolio: residentPlanPortfolioSnapshot(input),
  };
}

export function futureDamageWindow(poolAvailable: boolean) {
  let state = createGameAfterSetup({
    matchId: "current-future-damage-" + poolAvailable,
    seed: "current-future-break-payment",
    runnerDeck,
    corpDeck,
  });
  releaseAiMatchRuntime(state.matchId);
  matches.add(state.matchId);
  const draw = getLegalActions(state, "corp").find(
    (a) => a.type === "mandatory_draw",
  );
  assert.ok(draw);
  state = futureNativeStep(state, draw).state;
  RealEngineFixtureBuilder.forState(state)
    .withRunnerGripSize(0)
    .withCorpHqSize(0)
    .withRunnerCredits(10)
    .withCorpCredits(3)
    .withRunnerProgramInstalled(283)
    .withRunnerProgramInstalled(35)
    .withRunnerCardInGrip(247)
    .withRunnerCardInGrip(320)
    .withRunnerCardInGrip(326)
    .withRunnerCardInGrip(366)
    .withRezzedCorpIceOnServer("r1", 435)
    .withRezzedCorpIceOnServer("r1", 454)
    .withCorpRemoteRoot("r1", 411, 0, { faceup: true, rezzed: false });
  for (const definition of [405, 417]) {
    const id = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === definition,
    );
    assert.ok(id);
    state.corp.rd = state.corp.rd.filter((candidate) => candidate !== id);
    state.runner.scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "runner", zone: "scoreArea" },
      faceup: true,
      rezzed: true,
    });
  }
  const quiet = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]!.definitionId === 283,
  )!;
  const rent = state.runner.rig.programs.find(
    (id) => state.cardInstances[id]!.definitionId === 35,
  )!;
  const remote = state.corp.servers.find((s) => s.id === "r1")!;
  state.cardInstances[quiet]!.counters = { bit: 2 };
  state.runner.memoryUsed = state.runner.rig.programs.reduce(
    (sum, id) =>
      sum +
      runnerInstalledProgramMemoryCost(
        state.cardInstances[id]!,
        CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!,
      ),
    0,
  );
  // The authored installations and scored cards predate this native turn.
  beginCorpDevelopmentTurn(state);
  const end = getLegalActions(state, "corp").find((a) => a.type === "end_turn");
  assert.ok(end);
  state = futureNativeStep(state, end).state;
  const beforeRun = state;
  const start = futureDecision(state);
  expect(start.action.type).toBe("start_run");
  expect(start.action.payload?.serverId).toBe("r1");
  const root = start.portfolio!.rootForegroundInstanceId;
  expect(
    start.portfolio!.instances.find((p) => p.instanceId === root)?.moduleId,
  ).toBe("runner.contest_remote");
  const started = futureNativeStep(
    state,
    start.action,
    start.decision.selectedChoices,
  );
  state = started.state;
  const allow = getLegalActions(state, "runner").find(
    (a) => a.type === "continue_run",
  );
  assert.ok(allow);
  // Script only the triggering subroutine; its actual Engine effect is the
  // starting condition of this test, not a claim about the AI's outer-ICE choice.
  const triggered = futureNativeStep(state, allow);
  state = triggered.state;
  expect(state.timingPoint).toBe("run.jack_out_window");
  expect(state.run?.nextEncounterFatalDamage).toBe(3);
  expect(state.run?.position).toMatchObject({
    kind: "ice",
    serverId: "r1",
    iceIndex: 0,
  });
  let replayed = beforeRun;
  for (const command of [started.command, triggered.command]) {
    const action = getLegalActions(replayed, command.side).find(
      (a) => a.actionId === command.actionId,
    );
    assert.ok(action);
    replayed = futureNativeStep(
      replayed,
      action,
      command.selectedChoices,
    ).state;
  }
  expect(hashGameState(replayed)).toBe(hashGameState(state));
  // Explicit current liquidity condition after the real AI Run start. Native
  // suffix replay begins here; no unplayed card is claimed as a spending cause.
  state = structuredClone(state);
  state.runner.credits = poolAvailable ? 1 : 0;
  state.cardInstances[quiet]!.counters!.bit = poolAvailable ? 2 : 0;
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return {
    state,
    root,
    quiet,
    rent,
    banpei: remote.ice[0]!,
    agenda: remote.root[0]!,
  };
}
