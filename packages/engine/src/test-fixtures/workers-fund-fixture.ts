import { createGameAfterSetup, applyAction, getLegalActions } from "../index";
import type { DeckDefinition, GameState, LegalAction } from "@netgrid/shared";
import { patienceCorpDeck } from "./patience-fixture";
import {
  apply,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";

export const workersFundDeck: DeckDefinition = {
  id: "workers-fund-native",
  name: "Workers' Fund",
  side: "runner",
  identity: 587,
  cards: [
    { id: 1222, quantity: 2 },
    { id: 1046, quantity: 16 },
  ],
};
export function workersFundFixture(installed = true, credits = 5) {
  let state = createGameAfterSetup({
    seed: "workers-fund-native",
    runnerDeck: workersFundDeck,
    corpDeck: patienceCorpDeck,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = credits;
  const source = moveRunnerCardToGrip(state, 1222);
  const before = structuredClone(state);
  if (installed)
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
  return { state, before, source };
}
export function withdrawals(state: GameState, source: string) {
  return getLegalActions(state, "runner").filter(
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
}
export function applyFundAction(
  state: GameState,
  action: LegalAction,
): GameState {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(JSON.stringify(result));
  return result.state;
}
export function withdraw(state: GameState, source: string, amount: number) {
  const action = withdrawals(state, source).find(
    (a) => a.payload?.hostedCreditTakeAmount === amount,
  );
  if (!action) throw Error("withdrawal_missing:" + amount);
  return applyFundAction(state, action);
}
