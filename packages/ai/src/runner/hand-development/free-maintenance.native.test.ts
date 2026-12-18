import { expect, it } from "vitest";
import { applyAction, createGameAfterSetup, hashState, replayEvents } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  apply, moveRunnerCardCopyToGrip, ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK, toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

it("binds the real free maintenance choice to Development and restores its exact offered card", () => {
  const decks = {
    corpDeck: ONR_V1_1_2K_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [...ONR_V1_1_2K_RUNNER_DECK.cards.filter((card) => ![718, 689].includes(card.id)), { id: 718, quantity: 1 }, { id: 689, quantity: 1 }],
    },
  };
  let state = toRunnerTurn(createGameAfterSetup({ seed: "mw-r48-native-ai", ...decks }));
  const restore = moveRunnerCardCopyToGrip(state, 689);
  state = apply(state, "runner", (a) => a.type === "install_card" && a.source === restore);
  state.cardInstances[restore]!.maintenance = true;
  const event = moveRunnerCardCopyToGrip(state, 718);
  state = apply(state, "runner", (a) => a.type === "play_event" && a.source === event);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    decisionId: "mw-r48-native-ai",
    profileId: "mw-r48",
    ownDeckSnapshot: {
      deckSnapshotId: "mw-r48-native-ai",
      side: "runner",
      cards: decks.runnerDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const result = chooseAiAction(input);
  expect(result.fallbackUsed || result.timeoutUsed).toBe(false);
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(result.selectedChoices).toMatchObject({
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: [restore],
  });
  const after = applyAction(state, {
    matchId: state.matchId,
    side: "runner",
    actionId: result.actionId!,
    selectedChoices: result.selectedChoices!,
    clientKnownStateVersion: state.stateVersion,
  });
  expect(after.ok).toBe(true);
  if (!after.ok) throw Error(after.error.message);
  expect(after.state.cardInstances[restore]!.maintenance).toBeUndefined();
  expect(replayEvents(state, after.state.eventLog.slice(state.eventLog.length))).toMatchObject(
    { ok: true, actualFinalStateHash: hashState(after.state) },
  );
});
