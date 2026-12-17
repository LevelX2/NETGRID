import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type Side } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { cyberPsychosis, cyberPsychosisFixture, findCyberPsychosisRoll } from "../../../../../tests/cards/cyber-psychosis/fixture";
import { keepOnlyCorpHqCards } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
function execute(state: GameState, side: Side, actionId: string, selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"]) {
  const submitted = applyAction(state, {
    matchId: state.matchId, side, actionId, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "cyber-psychosis-native-"+state.stateVersion+"-"+actionId,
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
      side, deckSnapshotId: "cyber-psychosis-native-"+side,
      cards: [...deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        ...(side === "corp" ? [{ cardId: cyberPsychosis, quantity: 1 }] : [])],
    },
  });
  const result = chooseAiAction(input);
  const actual = getLegalActions(state, side).find((a) => a.actionId === result.actionId);
  expect(actual).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { actual: actual!, result, next: execute(state, side, actual!.actionId, result.selectedChoices) };
}
it("takes the legal pressure operation rather than a credit when the tagged Runner has cybernetics", () => {
  const f = cyberPsychosisFixture("corp-plan");
  keepOnlyCorpHqCards(f.corp, [f.source]);
  const chosen = decide(f.corp, "corp");
  expect(chosen.actual).toMatchObject({ type: "play_operation", source: f.source });
  expect(chosen.result.decisionDebug?.planFirstDecision?.route?.actionId).toBe(chosen.actual.actionId);
  expect(chosen.next.runnerCyberPsychosis?.markers).toBe(1);
  const other = getLegalActions(f.corp, "corp").find((a) => a.type === "gain_credit")!;
  expect(execute(f.corp, "corp", other.actionId).runnerCyberPsychosis).toBeUndefined();
});
it("the Runner actually pays the safe hardware cost rather than chancing a run with the last marker", () => {
  const f = findCyberPsychosisRoll(3, false, true);
  expect(f.runner.runner.tags).toBe(0);
  const chosen = decide(f.runner, "runner");
  expect(chosen.actual.payload?.runnerAbility).toBe("remove_runner_cyber_psychosis");
  expect(chosen.result.decisionDebug?.planFirstDecision?.route?.actionId).toBe(chosen.actual.actionId);
  expect(chosen.next.runnerCyberPsychosis).toBeUndefined();
  expect(chosen.actual.source).toBe(f.cyber);
  expect(chosen.next.runner.heap).toContain(chosen.actual.source);
  expect(chosen.next.runner.rig.hardware).toContain(f.armored);
  expect(chosen.next.runner.rig.hardware).toContain(f.ordinary);
  const alternative = getLegalActions(f.runner, "runner").find((a) => a.type === "start_run" && a.payload?.serverId === "archives")!;
  const attempted = execute(f.runner, "runner", alternative.actionId);
  expect(attempted.run).toBeUndefined();
  expect(attempted.runnerCyberPsychosis?.markers).toBe(1);
  expect(attempted.runnerTurnFlags?.successfulRunThisTurn).toBeFalsy();
});
