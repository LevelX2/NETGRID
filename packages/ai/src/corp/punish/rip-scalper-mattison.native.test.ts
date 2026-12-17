import { uninstallCorpInstalledCardToHq } from "../../../../engine/src/game/state/zone-mutation";
import { addCorpCardToHqForTest, addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { scalper, scalperFixture } from "../../../../../tests/cards/fort-trash-protection/fixture";
import { keepOnlyCorpHqCards, toCorpTurnFromRunnerMain } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
function execute(state: GameState, actionId: string, selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"]) {
  const submitted = applyAction(state, {
    matchId: state.matchId, side: "corp", actionId, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "scalper-mattison-native-"+state.stateVersion+"-"+actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  expect(replayEvents(state, submitted.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(submitted.state));
  return submitted.state;
}
it("installs the protection in the developed subsidiary fort instead of taking a credit", () => {
  const f = scalperFixture("absent");
  const state = toCorpTurnFromRunnerMain(f.state);
  // No immediate agenda-scoring line: the advanced development station is a
  // worthwhile protection target, not a reason to postpone an almost-ready score.
  uninstallCorpInstalledCardToHq(state, f.advanced);
  const station = addRezzedCorpRootForTest(state, 1166, "r1", "mattison-ai-development");
  state.cardInstances[station]!.advancementCounters = 2;
  const sysop = addCorpCardToHqForTest(state, scalper, "mattison-ai");
  keepOnlyCorpHqCards(state, [sysop]);
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp", deckSnapshotId: "scalper-mattison-native-install",
      cards: [...DEMO_DECKS.demo_corp_001.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: scalper, quantity: 1 }],
    },
  });
  const result = chooseAiAction(input);
  const choices = getLegalActions(state, "corp");
  const actual = choices.find((a) => a.actionId === result.actionId);
  expect(actual).toMatchObject({ type: "install_card", source: sysop, payload: { serverId: "r1" } });
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  expect(result.decisionDebug?.planFirstDecision?.route?.actionId).toBe(actual!.actionId);
  const next = execute(state, actual!.actionId, result.selectedChoices);
  expect(choices.some((a) => a.type === "install_card" && a.source === sysop && a.payload?.serverId === "hq")).toBe(false);
  expect(next.cardInstances[sysop]).toMatchObject({ zone: { zone: "serverRoot", serverId: "r1" }, rezzed: false });
  const rez = getLegalActions(next, "corp").find((a) => a.type === "rez_card" && a.source === sysop)!;
  const rezzed = execute(next, rez.actionId);
  expect(rezzed.corp.credits).toBe(next.corp.credits - 3);
  expect(rezzed.cardInstances[sysop]?.rezzed).toBe(true);
  const alternate = choices.find((a) => a.type === "gain_credit")!;
  expect(execute(state, alternate.actionId).corp.hq).toContain(sysop);
});
