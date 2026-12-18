import { expect, it } from "vitest";
import { applyAction, createGameAfterSetup } from "@netgrid/engine";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import {
  apply, moveRunnerCardCopyToGrip, putRunnerCardOnTopOfStack,
  ONR_V1_1_2K_CORP_DECK, ONR_V1_1_2K_RUNNER_DECK, toRunnerTurn,
} from "../../../../engine/src/test-fixtures/mechanic-smoke-fixtures";

it("binds the newly drawn hardware to Development without giving the Corp the other options", () => {
  const decks = {
    corpDeck: ONR_V1_1_2K_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [...ONR_V1_1_2K_RUNNER_DECK.cards.filter((card) => ![633, 689].includes(card.id)), { id: 633, quantity: 1 }, { id: 689, quantity: 1 }],
    },
  };
  const initial = toRunnerTurn(createGameAfterSetup({ seed: "mw-r26-native-ai", ...decks }));
  const event = moveRunnerCardCopyToGrip(initial, 633);
  const target = putRunnerCardOnTopOfStack(initial, 689);
  const state = apply(initial, "runner", (a) => a.type === "play_event" && a.source === event);
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard", decisionId: "mw-r26-native-ai", profileId: "mw-r26",
    ownDeckSnapshot: {
      deckSnapshotId: "mw-r26-native-ai", side: "runner",
      cards: decks.runnerDeck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
  const result = chooseAiAction(input);
  expect(result.fallbackUsed || result.timeoutUsed).toBe(false);
  expect(result.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId).toBe("runner.develop_board_and_hand");
  expect(result.selectedChoices).toMatchObject({
    choiceId: state.pendingChoice!.choiceId,
    selectedOptionIds: [target],
  });
  const after = applyAction(state, {
    matchId: state.matchId, side: "runner", actionId: result.actionId!,
    selectedChoices: result.selectedChoices!, clientKnownStateVersion: state.stateVersion,
  });
  expect(after.ok).toBe(true);
  if (!after.ok) throw Error(after.error.message);
  expect(after.state.runner.credits).toBe(initial.runner.credits + 1);
  expect(after.state.runner.grip).toContain(target);
  expect(after.state.eventLog.at(-1)?.publicPayload.publicRevealDefinitionId).toBe(689);
});
