import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { applyChoice, toCorpTurnFromRunnerMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { resourceControl, resourceControlFixture, taggedResourceControlFixture } from "../../../../../tests/cards/resource-control/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
function execute(state: GameState, side: Side, actionId: string, selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"]) {
  const submitted = applyAction(state, {
    matchId: state.matchId, side, actionId, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "resource-control-native-"+state.stateVersion+"-"+actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  expect(replayEvents(state, submitted.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(submitted.state));
  return submitted.state;
}
function decide(state: GameState, side: Side) {
  const deck = side === "corp" ? DEMO_DECKS.demo_corp_001 : DEMO_DECKS.demo_runner_001;
  const input = buildAiDecisionInput(state, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      side,
      deckSnapshotId: "resource-control-native-"+side,
      cards: [...deck.cards, ...(side === "corp" ? [{ id: resourceControl, quantity: 1 }] : [])]
        .map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const result = chooseAiAction(input);
  const actual = getLegalActions(state, side).find((a) => a.actionId === result.actionId);
  expect(actual).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { actual: actual!, result, next: execute(state, side, actual!.actionId, result.selectedChoices) };
}
it("binds the private current discard in the Runner defense plan and finishes the same draw sequence", () => {
  const f = taggedResourceControlFixture();
  const choice = f.offered.pendingChoice!;
  const selected = decide(f.offered, "runner");
  expect(selected.result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
  expect(selected.result.selectedChoices).toMatchObject({ choiceId: choice.choiceId });
  const selection = selected.result.selectedChoices;
  const selectedIds = selection && !Array.isArray(selection) ? selection.selectedOptionIds : undefined;
  const selectedId: unknown = Array.isArray(selectedIds) ? selectedIds[0] : undefined;
  const one = choice.options.find((row) => row.id === selectedId);
  expect(one).toBeDefined();
  expect(selected.next.runner.heap).toContain(one!.value);
  expect(selected.next.runnerDrawSequence).toBeUndefined();
  const alternative = choice.options.find((row) => row.id !== one!.id)!;
  const other = applyChoice(f.offered, "runner", alternative.id);
  expect(other.runner.heap).toContain(alternative.value);
  expect(other.runner.heap).not.toContain(one!.value);
  expect(getPlayerView(f.offered, "corp").pendingChoice?.options ?? []).toHaveLength(0);
});
it("the Corp rezzes the installed draw pressure source against a tagged Runner instead of gaining one credit", () => {
  const f = resourceControlFixture({ tagged: true });
  const state = toCorpTurnFromRunnerMain(f.state);
  const source = f.sources[0]!;
  state.corp.credits = 4;
  state.cardInstances[source]!.rezzed = false;
  state.cardInstances[source]!.faceup = false;
  // Construct a funded but undeveloped HQ; the alternative is still an actual legal credit click.
  for (const id of state.corp.hq.splice(0)) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  expect(getLegalActions(state, "corp").some((a) => a.type === "rez_card" && a.source === source)).toBe(true);
  const decision = decide(state, "corp");
  expect(decision.actual).toMatchObject({ type: "rez_card", source });
  expect(decision.next.corp.credits).toBe(3);
  expect(decision.next.cardInstances[source]!.rezzed).toBe(true);
  const other = getLegalActions(state, "corp").find((a) => a.type === "gain_credit")!;
  expect(execute(state, "corp", other.actionId).cardInstances[source]!.rezzed).toBe(false);
});
