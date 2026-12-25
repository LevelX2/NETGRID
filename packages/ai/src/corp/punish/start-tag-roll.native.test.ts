import { afterEach, expect, it } from "vitest";
import {
  applyAction,
  buildMatchPlayerOffer,
  createGameAfterSetup,
  getPlayerView,
  hashGameState,
  replayEvents,
} from "@netgrid/engine";
import { addRezzedCorpRootForTest } from "../../../../engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  toRunnerTurnFromCorpMain,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import {
  resetResidentPlanPortfolioMemory,
  residentPlanPortfolioSnapshot,
} from "../../plans/resident-plan-portfolio-memory";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { selectedCorpStartTagRoll } from "./start-tag-roll";
import type { PunishState } from "./punish-types";

afterEach(resetResidentPlanPortfolioMemory);

it("binds the cost-free start tag roll through Punish and applies it natively", () => {
  const corpDeck = ONR_V1_1_2K_CORP_DECK;
  let state = createGameAfterSetup({
    seed: "native-start-tag-roll",
    corpDeck,
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  const sourceCardId = addRezzedCorpRootForTest(state, 25, "r1", "tag-roll");
  state = toRunnerTurnFromCorpMain(state);
  state.runnerTurnFlags = { ...state.runnerTurnFlags!, runAttemptsThisTurn: 4 };
  const initial = apply(
    state,
    "runner",
    (action) => action.type === "end_turn",
  );
  const input = buildAiDecisionInput(initial, "corp", {
    difficulty: "hard",
    decisionId: "native-start-tag-roll",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map(({ id, quantity }) => ({
        cardId: id,
        quantity,
      })),
    },
  });
  const choice = input.playerView.pendingChoice!;
  expect(choice.continuation).toMatchObject({
    family: "corp_start_turn_tag_roll",
    sourceCardInstanceId: sourceCardId,
    runAttempts: 4,
    createdAtStateVersion: initial.stateVersion,
  });
  expect(getPlayerView(initial, "runner").pendingChoice).toBeUndefined();
  expect(
    buildMatchPlayerOffer(getPlayerView(initial, "corp")).pendingChoice,
  ).not.toHaveProperty("continuation");
  const decision = chooseAiAction(input, { persistTacticalPlanMemory: true });
  const portfolio = residentPlanPortfolioSnapshot(input)!;
  const plan = decision.decisionDebug?.planFirstDecision;
  expect(
    portfolio.instances.find(
      (instance) => instance.instanceId === plan?.leafExecutorInstanceId,
    )?.moduleId,
  ).toBe("corp.punish_campaign");
  const action = input.legalActions.find(
    (item) => item.actionId === decision.actionId,
  )!;
  expect(decision.selectedChoices).toMatchObject({
    choiceId: choice.choiceId,
    selectedOptionIds: ["use"],
  });
  expect(() => selectedCorpStartTagRoll(input, action)).toThrow(
    "window_origin_missing",
  );
  const result = applyAction(initial, {
    matchId: initial.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: initial.stateVersion,
    selectedChoices: decision.selectedChoices!,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.randomDrawRecords).toHaveLength(
    initial.randomDrawRecords.length + 4,
  );
  expect(result.state.corp.credits).toBe(initial.corp.credits);
  const replay = replayEvents(initial, [result.event]);
  if (!replay.ok) throw Error("Start tag roll replay failed");
  expect(hashGameState(replay.state)).toBe(hashGameState(result.state));

  // Exercise the alternate bound invocation using the same real offer.
  const declinedPortfolio = structuredClone(portfolio);
  const executor = declinedPortfolio.instances.find(
    (instance) => instance.instanceId === declinedPortfolio.executorInstanceId,
  )!;
  (
    executor.moduleState as PunishState
  ).signal.startTagRollChoice!.selectedOptionId = "decline";
  const decline = applyAction(initial, {
    matchId: initial.matchId,
    side: "corp",
    actionId: action.actionId,
    clientKnownStateVersion: initial.stateVersion,
    selectedChoices: {
      choiceId: choice.choiceId,
      selectedOptionIds: selectedCorpStartTagRoll(
        input,
        action,
        declinedPortfolio,
      ),
    },
  });
  if (!decline.ok) throw Error(decline.error.message);
  expect(decline.state.randomDrawRecords).toEqual(initial.randomDrawRecords);
  expect(decline.state.runner.tags).toBe(initial.runner.tags);

  const changedOffer = structuredClone(input);
  const changedReceipt = changedOffer.playerView.pendingChoice!.continuation;
  if (changedReceipt?.family !== "corp_start_turn_tag_roll")
    throw Error("Missing start tag-roll receipt");
  changedReceipt.runAttempts += 1;
  expect(() =>
    selectedCorpStartTagRoll(
      changedOffer,
      changedOffer.legalActions[0]!,
      portfolio,
    ),
  ).toThrow("window_origin_missing");
});
