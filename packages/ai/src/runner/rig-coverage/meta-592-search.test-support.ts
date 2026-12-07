import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { expect } from "vitest";
import {
  applyAction,
  getLegalActions,
  hashGameState,
  validateGameState,
} from "@netgrid/engine";
import type {
  GameState,
  LegalAction,
  PlayerAction,
  Side,
} from "@netgrid/shared";
import { CARD_DEFINITIONS_BY_ID } from "../../../../engine/src/card-definitions";
import { runnerInstalledProgramMemoryCost } from "../../../../engine/src/game/install/runner-program-install-memory";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import type { AiDeckStrategyDeckSnapshot } from "../../deck-strategy-snapshot";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { releaseAiMatchRuntime } from "../../runtime/match-runtime-memory";
import { residentPlanPortfolioSnapshot } from "../../plans/resident-plan-portfolio-memory";

const model = JSON.parse(
  readFileSync(
    new URL(
      "../../runtime/test-fixtures/meta592-bound-search-current-position.json",
      import.meta.url,
    ),
    "utf8",
  ),
) as {
  testModel: { kind: string };
  ownDeckSnapshot: AiDeckStrategyDeckSnapshot;
  corpDeckSnapshot: AiDeckStrategyDeckSnapshot;
  state: GameState;
};
const matches = new Set<string>();

export function releaseSearchFixtures() {
  for (const id of matches) releaseAiMatchRuntime(id);
  matches.clear();
}

export function searchPosition(source: "stack" | "heap", credits = 59) {
  expect(model.testModel.kind).toBe("controlled_current_rules_position");
  const state = structuredClone(model.state);
  releaseAiMatchRuntime(state.matchId);
  matches.add(state.matchId);
  state.runner.credits = credits;
  if (source === "stack") {
    // Author the contrasting source condition before deriving any AI facts.
    for (const id of state.runner.heap.filter(
      (id) => state.cardInstances[id]!.definitionId === 35,
    )) {
      state.runner.heap = state.runner.heap.filter(
        (candidate) => candidate !== id,
      );
      state.runner.stack.push(id);
      Object.assign(state.cardInstances[id]!, {
        zone: { side: "runner", zone: "stack" },
        faceup: false,
        rezzed: false,
      });
    }
    const cloak = state.runner.rig.programs.find(
      (id) => state.cardInstances[id]!.definitionId === 223,
    );
    assert.ok(cloak, "The competing Heap program must exist");
    state.runner.rig.programs = state.runner.rig.programs.filter(
      (id) => id !== cloak,
    );
    state.runner.heap.push(cloak);
    state.cardInstances[cloak]!.zone = { side: "runner", zone: "heap" };
    state.runner.memoryUsed = state.runner.rig.programs.reduce(
      (used, id) =>
        used +
        runnerInstalledProgramMemoryCost(
          state.cardInstances[id]!,
          CARD_DEFINITIONS_BY_ID[state.cardInstances[id]!.definitionId]!,
        ),
      0,
    );
  }
  expect(validateGameState(state)).toEqual({ ok: true, errors: [] });
  return state;
}

export function searchInput(state: GameState, side: Side = "runner") {
  const before = hashGameState(state);
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot:
      side === "runner" ? model.ownDeckSnapshot : model.corpDeckSnapshot,
  });
  expect(hashGameState(state)).toBe(before);
  return input;
}

export function chooseSearchAction(state: GameState, side: Side = "runner") {
  const input = searchInput(state, side);
  const before = structuredClone(input);
  const decision = chooseAiAction(input);
  expect(input).toEqual(before);
  expect(decision.fallbackUsed || decision.timeoutUsed).toBe(false);
  const action = getLegalActions(state, side).find(
    (candidate) => candidate.actionId === decision.actionId,
  );
  assert.ok(action, "The decision must select a current Engine LegalAction");
  return {
    input,
    decision,
    action,
    portfolio: residentPlanPortfolioSnapshot(input),
  };
}

export function searchChoiceIds(decision: ReturnType<typeof chooseAiAction>) {
  const ids = decision.selectedChoices?.selectedOptionIds;
  assert.ok(Array.isArray(ids) && ids.every((id) => typeof id === "string"));
  return ids as string[];
}

export function nativeSearchStep(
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
