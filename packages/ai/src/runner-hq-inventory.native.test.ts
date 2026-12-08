import { applyAction, createGameAfterSetup, getLegalActions } from "@netgrid/engine";
import type { DeckDefinition, GameState, LegalAction, PlayerAction, Side } from "@netgrid/shared";
import { describe, expect, it } from "vitest";
import { reconstructBeliefState } from "./belief-state";
import { RealEngineFixtureBuilder } from "./evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "./runtime/ai-decision-input";

const runnerDeck: DeckDefinition = {
  id: "hq-knowledge-runner",
  name: "HQ knowledge Runner",
  side: "runner",
  identity: 587,
  cards: [{ id: 50, quantity: 3 }, { id: 284, quantity: 12 }],
};
const corpDeck: DeckDefinition = {
  id: "hq-knowledge-corp",
  name: "HQ knowledge Corp",
  side: "corp",
  identity: 3,
  cards: [442, 449, 450, 596].map((id) => ({ id, quantity: 3 })),
};

function apply(
  state: GameState,
  side: Side,
  type: LegalAction["type"],
  match: (action: LegalAction) => boolean = () => true,
  selectedChoices?: PlayerAction["selectedChoices"],
): GameState {
  const action = getLegalActions(state, side).find((candidate) => candidate.type === type && match(candidate));
  if (!action) throw new Error("Missing " + side + " " + type + " at " + state.stateVersion);
  const result = applyAction(state, {
    matchId: state.matchId,
    side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw new Error(result.error.message);
  return result.state;
}

function hqKnowledge(state: GameState) {
  const input = buildAiDecisionInput(state, "runner", {
    ownDeckSnapshot: { deckSnapshotId: runnerDeck.id, side: "runner", cards: runnerDeck.cards.map(({id, quantity}) => ({ cardId: id, quantity })) },
  });
  return reconstructBeliefState(input).runnerOpponentModel!.hqHandMemory;
}

function moveTestCardToTop(state: GameState, definitionId: number) {
  const index = state.corp.rd.findIndex((id) => state.cardInstances[id]!.definitionId === definitionId);
  if (index < 0) throw new Error("Fixture is missing an R&D card " + definitionId);
  state.corp.rd.unshift(state.corp.rd.splice(index, 1)[0]!);
}

function fixture() {
  let state = createGameAfterSetup({ seed: "coupled-hq-installations", runnerDeck, corpDeck });
  RealEngineFixtureBuilder.forState(state)
    .withCorpHqSize(0)
    .withCorpCardInHq(442)
    .withCorpCardInHq(449)
    .withRunnerResourceInstalled(50, {})
    .withRunnerCredits(12)
    .withCorpCredits(20);
  moveTestCardToTop(state, 596);
  moveTestCardToTop(state, 450);
  state = apply(state, "corp", "mandatory_draw");
  state = apply(state, "corp", "end_turn");
  state = apply(state, "runner", "activated_card_ability", (action) =>
    state.cardInstances[action.source]?.definitionId === 50);
  state = apply(state, "runner", "resolve_choice", undefined, { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: ["done"] });
  expect(hqKnowledge(state)).toMatchObject({ allCardsKnown: true, knownDefinitions: [442, 449, 450] });
  state = apply(state, "runner", "end_turn");
  state = apply(state, "corp", "mandatory_draw");
  state = apply(state, "corp", "install_card", (action) =>
    state.cardInstances[action.source]?.definitionId === 442 && action.payload?.serverId === "hq");
  state = apply(state, "corp", "install_card", (action) =>
    state.cardInstances[action.source]?.definitionId === 449 && action.payload?.serverId === "archives");
  state = apply(state, "corp", "play_operation", (action) =>
    state.cardInstances[action.source]?.definitionId === 596);
  return apply(state, "corp", "end_turn");
}

function startProbe(state: GameState, serverId: string): GameState {
  return apply(state, "runner", "start_run", (action) => action.payload?.serverId === serverId);
}

function finishProbe(state: GameState): GameState {
  for (let step = 0; state.run && step < 12; step += 1) {
    const options = getLegalActions(state, "runner");
    const action = options.find(({type}) => type === "jack_out" || type === "continue_run" || type === "access_card" || type === "decline_trash");
    state = action
      ? apply(state, "runner", action.type, ({actionId}) => actionId === action.actionId)
      : apply(state, "corp", "decline_rez");
  }
  expect(state.run).toBeUndefined();
  return state;
}

describe("Runner HQ provenance through native Corp installations", () => {
  it.each([["hq", "archives", 442], ["archives", "hq", 449]] as const)(
    "reconciles opaque %s and %s installations in observed rez order",
    (first, second, firstDefinition) => {
      let state = fixture();
      expect(hqKnowledge(state)).toMatchObject({
        handCount: 1,
        allCardsKnown: false,
        ledger: { minimumUnknownCount: 0, unknownRestCount: 0 },
      });
      state = startProbe(state, first);
      state = apply(state, "corp", "rez_ice");
      expect(hqKnowledge(state).ledger.possibleDefinitions?.map(({definitionId}) => definitionId))
        .toEqual([442, 449, 450].filter((id) => id !== firstDefinition));
      state = finishProbe(state);
      state = startProbe(state, second);
      state = apply(state, "corp", "rez_ice");
      expect(hqKnowledge(state)).toMatchObject({ allCardsKnown: true, knownDefinitions: [450] });
    },
  );
});