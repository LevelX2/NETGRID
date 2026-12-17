import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { shanghai, shanghaiFixture } from "../../../../../tests/cards/shanghai-loop/fixture";
import { keepOnlyCorpHqCards, moveCorpCardToHq, toCorpTurnFromRunnerMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
function execute(state: GameState, actionId: string, selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"]) {
  const submitted = applyAction(state, {
    matchId: state.matchId, side: "corp", actionId, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "shanghai-native-"+state.stateVersion+"-"+actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  expect(replayEvents(state, submitted.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(submitted.state));
  return submitted.state;
}
it("pays the region's automatic rez in the protected fort instead of taking a credit", () => {
  const f = shanghaiFixture(0);
  const state = toCorpTurnFromRunnerMain(f.state);
  const region = moveCorpCardToHq(state, shanghai);
  keepOnlyCorpHqCards(state, [region]);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp", deckSnapshotId: "shanghai-native-install",
      cards: [...DEMO_DECKS.demo_corp_001.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: shanghai, quantity: 1 }],
    },
  });
  const result = chooseAiAction(input);
  const choices = getLegalActions(state, "corp");
  const actual = choices.find((a) => a.actionId === result.actionId);
  expect(actual).toMatchObject({ type: "install_card", source: region, payload: { serverId: "r1" } });
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(result.decisionDebug?.planFirstDecision?.route?.actionId).toBe(actual!.actionId);
  const next = execute(state, actual!.actionId, result.selectedChoices);
  expect(next.corp.credits).toBe(state.corp.credits - 2);
  expect(next.cardInstances[region]!.rezzed).toBe(true);
  const alternate = choices.find((a) => a.type === "gain_credit")!;
  expect(execute(state, alternate.actionId).corp.hq).toContain(region);
});
