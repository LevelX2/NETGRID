import type { GameState, LegalAction, Side } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  apply,
  applyChoices,
  moveCorpCardToHq,
  removeEverywhere,
} from "./mechanic-smoke-fixtures";

export const WRONG_ADDRESS = 693;
export const WRONG_ADDRESS_ICE = 622;

export function wrongAddressFixture(corpCredits = 5): GameState {
  let state = createGameAfterSetup({
    seed: "wrong-address",
    corpDeck: {
      ...ONR_V1_1_2K_CORP_DECK,
      cards: [
        ...ONR_V1_1_2K_CORP_DECK.cards,
        { id: WRONG_ADDRESS_ICE, quantity: 2 },
        { id: 667, quantity: 1 },
      ],
    },
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [
        ...ONR_V1_1_2K_RUNNER_DECK.cards,
        { id: WRONG_ADDRESS, quantity: 3 },
      ],
    },
  });
  state = apply(state, "corp", (action) => action.type === "mandatory_draw");
  for (const id of [...state.runner.grip]) {
    removeEverywhere(state, id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  for (const id of [...state.corp.hq]) {
    removeEverywhere(state, id);
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  for (const [id, instance] of Object.entries(state.cardInstances)) {
    if (instance.definitionId !== WRONG_ADDRESS) continue;
    removeEverywhere(state, id);
    state.runner.grip.push(id);
    instance.zone = { side: "runner", zone: "grip" };
    instance.faceup = false;
  }
  moveCorpCardToHq(state, WRONG_ADDRESS_ICE);
  state.corp.credits = corpCredits;
  state.runner.credits = 0;
  return state;
}

export function finishWrongAddressTurn(
  state: GameState,
  side: Side,
): GameState {
  state = apply(state, side, (action) => action.type === "end_turn");
  while (state.pendingChoice?.source === "discard_phase") {
    const choice = state.pendingChoice;
    state = applyChoices(
      state,
      choice.side,
      choice.options.slice(0, choice.minSelections).map((option) => option.id),
    );
  }
  return state;
}

export function installWrongAddressIce(state: GameState): GameState {
  return apply(
    state,
    "corp",
    (action) =>
      action.type === "install_card" &&
      state.cardInstances[action.source]?.definitionId === WRONG_ADDRESS_ICE &&
      action.payload?.serverId === "hq",
  );
}

export function isWrongAddressPlay(action: LegalAction): boolean {
  return action.type === "play_event";
}

export function wrongAddressRunnerWindow(corpCredits = 5): GameState {
  return finishWrongAddressTurn(
    installWrongAddressIce(wrongAddressFixture(corpCredits)),
    "corp",
  );
}
