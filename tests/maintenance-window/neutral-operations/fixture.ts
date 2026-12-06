import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
} from "../../../packages/shared/src/index";

export const prototypeCorpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "neutral-operations-isolated-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 627, quantity: 2 },
    { id: 628, quantity: 2 },
    { id: 29, quantity: 1 },
  ],
};

export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: Record<string, unknown>,
): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok)
    throw new Error(result.error.code + ": " + result.error.message);
  return result.state;
}

export function fixture(definitionId: number, credits = 1): GameState {
  let state = createGameAfterSetup({
    seed: "neutral-operations-prototype-v1",
    corpDeck: {
      ...prototypeCorpDeck,
      cards: prototypeCorpDeck.cards.some((c) => c.id === definitionId)
        ? prototypeCorpDeck.cards
        : [...prototypeCorpDeck.cards, { id: definitionId, quantity: 1 }],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find(
      (action) => action.type === "mandatory_draw",
    )!,
  );
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
  moveToHq(state, definitionId);
  state.corp.credits = credits;
  return state;
}

export function moveToHq(state: GameState, definitionId: number) {
  const id = state.corp.rd.find(
    (id) => state.cardInstances[id]!.definitionId === definitionId,
  );
  if (!id) throw new Error("prototype_fixture_card_missing: " + definitionId);
  state.corp.rd = state.corp.rd.filter((other) => other !== id);
  state.corp.hq.push(id);
  state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  return id;
}

export function operation(state: GameState, definitionId: number) {
  return getLegalActions(state, "corp").find(
    (action) =>
      action.type === "play_operation" &&
      state.cardInstances[action.source]?.definitionId === definitionId,
  );
}
