import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import { hqAccessShunt, passAllAccess, reachCentralBreach, shuntFixture } from "../../../../../tests/cards/central-access-shunt/fixture";
import { addRezzedCorpIceForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import { advanceSmokeRunToAccess } from "../../../../engine/src/test-fixtures/until-it-smokes-fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);
function execute(state: GameState, actionId: string, selectedChoices?: Parameters<typeof applyAction>[1]["selectedChoices"]) {
  const submitted = applyAction(state, {
    matchId: state.matchId, side: "runner", actionId, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "shunt-native-"+state.stateVersion+"-"+actionId,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!submitted.ok) throw Error(submitted.error.message);
  expect(replayEvents(state, submitted.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(submitted.state));
  return submitted.state;
}
function decide(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner", deckSnapshotId: "hq-shunt-native",
      cards: [...DEMO_DECKS.demo_runner_001.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: hqAccessShunt, quantity: 1 }],
    },
  });
  const result = chooseAiAction(input);
  const actual = getLegalActions(state, "runner").find((a) => a.actionId === result.actionId);
  expect(actual).toBeDefined();
  expect(result).toMatchObject({ fallbackUsed: false, timeoutUsed: false });
  return { actual: actual!, result, next: execute(state, actual!.actionId, result.selectedChoices) };
}
it("pays for the certified shunt to make a cheap R&D run reach the guarded HQ pile", () => {
  const f = shuntFixture("strategy");
  const ready = passAllAccess(reachCentralBreach(f.state, "hq"));
  addRezzedCorpIceForTest(ready, 440, "hq", "shunt-protected-hq-pile");
  ready.runner.credits = 16;
  const install = decide(ready);
  expect(install.actual).toMatchObject({ type: "install_card", source: f.source });
  expect(install.next.runner.credits).toBe(11);
  expect(install.result.decisionDebug?.planFirstDecision?.route?.actionId).toBe(install.actual.actionId);
  const withoutShunt = getLegalActions(ready, "runner").find((a) => a.type === "gain_credit")!;
  expect(execute(ready, withoutShunt.actionId).runner.rig.hardware).not.toContain(f.source);
  const use = decide(install.next);
  expect(use.actual).toMatchObject({ type: "start_run", payload: { serverId: "rd" } });
  expect(use.next.run?.attackedServerId).toBe("rd");
  expect(use.result.decisionDebug?.planFirstDecision?.route?.actionId).toBe(use.actual.actionId);
  const breach = advanceSmokeRunToAccess(use.next).run?.breach;
  expect(breach).toMatchObject({ serverId: "rd", pileServerId: "hq" });
});
