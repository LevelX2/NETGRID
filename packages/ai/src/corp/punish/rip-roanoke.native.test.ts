import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { applyAction, getLegalActions, getPlayerView, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { findRoanokeRoll, roanoke, roanokeAgenda, roanokeIce } from "../../../../../tests/cards/roanoke/fixture";
import { applyChoice, keepOnlyCorpHqCards } from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
function execute(state: GameState, actionId: string, selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"]) {
  const submitted = applyAction(state, {
    matchId: state.matchId, side: "corp", actionId, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "roanoke-native-"+state.stateVersion+"-"+actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  expect(replayEvents(state, submitted.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(submitted.state));
  return submitted.state;
}
function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "corp", deckSnapshotId: "roanoke-native",
      cards: [...DEMO_DECKS.demo_corp_001.cards.filter(({ id }) => ![roanoke, roanokeAgenda, roanokeIce].includes(id)).map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: roanoke, quantity: 1 }, { cardId: roanokeAgenda, quantity: 1 }, { cardId: roanokeIce, quantity: 2 }],
    },
  });
  const result = chooseAiAction(input);
  const actual = getLegalActions(state, "corp").find((a) => a.actionId === result.actionId);
  expect(actual).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { actual: actual!, result, next: execute(state, actual!.actionId, result.selectedChoices) };
}
it("takes the funded local install chance, chooses the protected agenda over ICE, and accepts free placement", () => {
  const f = findRoanokeRoll([1, 2]);
  keepOnlyCorpHqCards(f.state, [f.agenda, f.ice]);
  addRezzedCorpIceForTest(f.state, roanokeIce, "hq", "roanoke-safe-hq");
  addRezzedCorpIceForTest(f.state, roanokeIce, "rd", "roanoke-safe-rd");
  const start = decide(f.state);
  expect(start.actual).toMatchObject({ type: "activated_card_ability", source: f.source });
  expect(start.result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("corp.punish_campaign");
  expect(start.result.decisionDebug?.planFirstDecision?.route?.actionId).toBe(start.actual.actionId);

  const normal = getLegalActions(f.state, "corp").find((a) =>
    a.type === "install_card" && a.source === f.agenda && a.payload?.serverId === "r1")!;
  const withoutRoll = execute(f.state, normal.actionId);
  expect(withoutRoll.randomCounter).toBe(f.state.randomCounter);
  expect(withoutRoll.corp.credits).toBe(f.state.corp.credits);
  const installation = decide(start.next);
  expect(installation.next.cardInstances[f.agenda]!.zone).toMatchObject({ zone: "serverRoot", serverId: "r1" });
  expect(installation.next.cardInstances[f.ice]!.zone).toMatchObject({ zone: "hq" });
  const otherInstall = start.next.pendingChoice!.options.find((o) => o.value === f.ice)!;
  const iceAlternative = applyChoice(start.next, "corp", otherInstall.id);
  expect(iceAlternative.cardInstances[f.ice]!.zone).toMatchObject({ zone: "serverIce", serverId: "r1" });
  expect(iceAlternative.cardInstances[f.agenda]!.zone).toMatchObject({ zone: "hq" });
  const advanced = decide(installation.next);
  expect(advanced.result.selectedChoices).toMatchObject({ selectedOptionIds: ["advance"] });
  expect(advanced.next.cardInstances[f.agenda]!.advancementCounters).toBe(1);
  expect(applyChoice(installation.next, "corp", "decline").cardInstances[f.agenda]!.advancementCounters).toBe(0);
  expect(getPlayerView(start.next, "runner").pendingChoice?.options ?? []).toHaveLength(0);
});
