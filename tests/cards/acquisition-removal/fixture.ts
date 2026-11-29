import {
  createGameAfterSetup,
  getLegalActions,
  applyAction,
} from "../../../packages/engine/src/index";
import type {
  GameState,
  LegalAction,
  Side,
  DeckDefinition,
} from "../../../packages/shared/src/index";
import {
  ONR_V1_1_2K_CORP_DECK,
  apply,
  moveRunnerCardCopyToGrip,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export const runnerDeck = {
  id: "mw-acquisition-runner",
  name: "Acquisition Native fixture",
  side: "runner" as const,
  identity: 587,
  cards: [
    661, 662, 223, 35, 247, 48, 647, 651, 58, 186, 187, 211, 245, 191, 198,
  ].map((id) => ({ id, quantity: 3 })),
};
export const corpDeck = {
  ...ONR_V1_1_2K_CORP_DECK,
  id: "mw-divestment-corp",
  cards: [
    ...ONR_V1_1_2K_CORP_DECK.cards,
    { id: 663, quantity: 3 },
    { id: 99, quantity: 3 },
  ],
};
export function fixture(
  side: Side = "runner",
  deck: DeckDefinition = runnerDeck,
): GameState {
  const state = createGameAfterSetup({
    seed: "mw-661-663-native",
    runnerDeck: deck,
    corpDeck,
  });
  state.activeSide = side;
  state.phase = side === "runner" ? "runner_action_phase" : "corp_action_phase";
  state.timingPoint =
    side === "runner" ? "runner_action.main" : "corp_action.main";
  state.runner.credits = 30;
  state.runner.clicks = 20;
  state.corp.credits = 30;
  state.corp.clicks = 20;
  return state;
}
export function install(state: GameState, definitionId: number) {
  const id = moveRunnerCardCopyToGrip(state, definitionId);
  return {
    id,
    state: apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.payload?.cardId === id,
    ),
  };
}
export function activation(state: GameState, id: string) {
  return getLegalActions(state, "runner").find(
    (a) => a.type === "activated_card_ability" && a.source === id,
  );
}
export function submit(
  state: GameState,
  action: LegalAction,
  optionIds?: string[],
) {
  return applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    idempotencyKey: `native-${state.stateVersion}-${action.actionId}`,
    ...(optionIds
      ? {
          selectedChoices: {
            choiceId: state.pendingChoice!.choiceId,
            selectedOptionIds: optionIds,
          },
        }
      : {}),
  });
}
export function putInHeap(
  state: GameState,
  definitionId: number,
  faceup = true,
) {
  const id = moveRunnerCardCopyToGrip(state, definitionId);
  state.runner.grip = state.runner.grip.filter((x) => x !== id);
  state.runner.heap.push(id);
  state.cardInstances[id] = {
    ...state.cardInstances[id]!,
    zone: { side: "runner", zone: "heap" },
    faceup,
  };
  return id;
}
