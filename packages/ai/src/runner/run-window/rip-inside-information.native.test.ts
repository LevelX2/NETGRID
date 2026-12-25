import { applyAction, getLegalActions, hashState, replayEvents } from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type PlayerAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import { insideInformation, insideInformationFixture, preventSubroutine } from "../../../../../tests/cards/inside-information/fixture";
import { chooseAiAction } from "../../ai-runtime-public-entrypoints";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";
import { assessHiddenSubroutinePrevention } from "./hidden-subroutine-prevention-assessment";

function execute(state: GameState, id: string, selectedChoices?: PlayerAction["selectedChoices"]) {
  const result = applyAction(state, {
    matchId: state.matchId, side: "runner", actionId: id, clientKnownStateVersion: state.stateVersion,
    idempotencyKey: "interna-native-" + state.stateVersion + "-" + id, ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.message);
  expect(replayEvents(state, result.state.eventLog.slice(state.eventLog.length)).actualFinalStateHash).toBe(hashState(result.state));
  return result.state;
}

it("chooses and executes prevention on one real copied Trace rather than opening the Trace", () => {
  const { encountered: state } = insideInformationFixture();
  const input = buildAiDecisionInput(state, "runner", {
    difficulty: "hard",
    ownDeckSnapshot: {
      side: "runner", deckSnapshotId: "interna-native",
      cards: [...DEMO_DECKS.demo_runner_001.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
        { cardId: insideInformation, quantity: 1 }],
    },
  });
  const actions = getLegalActions(state, "runner");
  const offer = actions.find((a) => a.payload?.runnerAbility === preventSubroutine)!;
  const boundOffer = input.legalActions.find((a) => a.actionId === offer.actionId)!;
  const assessment = assessHiddenSubroutinePrevention(input, boundOffer);
  expect(assessment).toMatchObject({ admissible: true, binding: "current_window" });
  const result = chooseAiAction(input);
  expect(result.fallbackUsed).toBe(false);
  expect(result.actionId).toBe(offer.actionId);
  const prevented = execute(state, result.actionId!, result.selectedChoices);
  expect(prevented.trace).toBeUndefined();
  expect(prevented.runner.credits).toBe(state.runner.credits - 2);
  const alternative = actions.find((a) => a.type === "continue_run" && a.payload?.encounterContinue === true)!;
  expect(execute(state, alternative.actionId).trace).toBeDefined();
});
