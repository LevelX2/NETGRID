import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import { afterEach, expect, it } from "vitest";
import {
  installRunnerProgramForTest,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { perpetualAccess } from "../../../../../tests/cards/perpetual-access/fixture";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { resetResidentPlanPortfolioMemory } from "../../plans/resident-plan-portfolio-memory";

afterEach(resetResidentPlanPortfolioMemory);

const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: perpetualAccess, quantity: 1 },
    { id: 226, quantity: 1 },
  ],
};
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1125, quantity: 1 }],
};
function fixture(shown: boolean) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: `rip-perpetual-access-native-${shown}`,
      runnerDeck,
      corpDeck,
    }),
  );
  const probe = installRunnerProgramForTest(state, 226);
  const source = moveRunnerCardCopyToGrip(state, perpetualAccess);
  state.runner.credits = 0;
  state.runner.clicks = 2;
  const hazard = putCorpIceOnServer(state, "rd", 1125);
  state.cardInstances[hazard]!.rezzed = shown;
  state.cardInstances[hazard]!.faceup = shown;
  return { state, source, probe };
}
function execute(state: GameState, actionId: string) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "rip-sink-native-" + actionId,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(
    replayEvents(state, result.state.eventLog.slice(state.eventLog.length))
      .actualFinalStateHash,
  ).toBe(hashState(result.state));
  return result.state;
}
function choose(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner",
      deckSnapshotId: "rip-perpetual-access-native",
      cards: runnerDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const result = chooseAiAction(input);
  const decision = result.decisionDebug?.planFirstDecision;
  expect(result).toMatchObject({ timeoutUsed: false, fallbackUsed: false });
  expect(decision?.route).toMatchObject({
    actionId: result.actionId,
    stateVersion: state.stateVersion,
  });
  return { decision, result, input };
}

it("prepays the visible RIP defense from a legal zero-credit install instead of gaining one credit", () => {
  const { state, source, probe } = fixture(true);
  const { decision, result, input } = choose(state);
  expect(decision?.selectedPlan?.moduleId).toBe("runner.defense_and_recovery");
  expect(
    input.legalActions.find((a) => a.actionId === result.actionId),
  ).toMatchObject({ type: "install_card", source });
  const selected = execute(state, result.actionId!);
  expect(selected.runner.rig.programs).toEqual(
    expect.arrayContaining([source, probe]),
  );
  expect(selected.runner.credits).toBe(0);
  expect(selected.runner.clicks).toBe(1);
  const alternative = getLegalActions(state, "runner").find(
    (a) => a.type === "gain_credit",
  )!;
  const declined = execute(state, alternative.actionId);
  expect(declined.runner.rig.programs).not.toContain(source);
  expect(declined.runner.credits).toBe(1);
});
it("does not claim a specialized defense decision from a hidden ICE identity", () => {
  const { state } = fixture(false);
  const { result, decision, input } = choose(state);
  expect(input.playerView.servers.find((s) => s.id === "rd")?.ice[0]?.definitionId).toBeUndefined();
  expect(decision?.selectedPlan?.moduleId).not.toBe("runner.defense_and_recovery");
  expect(execute(state, result.actionId!).runner.clicks).toBeLessThan(state.runner.clicks);
});
