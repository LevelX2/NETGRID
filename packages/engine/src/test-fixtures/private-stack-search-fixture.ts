import { createGameAfterSetup } from "../index";
import {
  apply, applyChoices, ONR_V1_9_11_HIDDEN_ZONE_WIP_CORP_DECK,
  ONR_V1_9_11_HIDDEN_ZONE_WIP_RUNNER_DECK, putRunnerCardOnTopOfStack, toRunnerTurn,
} from "./mechanic-smoke-fixtures";
import { moveDistinctRunnerCardToGrip } from "./spare-part-memory-fixture";
import type { GameState } from "@netgrid/shared";

export const MANTIS_SEARCH = 311;

/** Controlled initial deck; both source copies and their choices use native actions. */
export function mantisSearchFixture() {
  const state = toRunnerTurn(createGameAfterSetup({
    seed:"mantis-private-search",
    corpDeck:ONR_V1_9_11_HIDDEN_ZONE_WIP_CORP_DECK,
    runnerDeck:{
      ...ONR_V1_9_11_HIDDEN_ZONE_WIP_RUNNER_DECK,
      cards:ONR_V1_9_11_HIDDEN_ZONE_WIP_RUNNER_DECK.cards.map(c =>
        c.id === MANTIS_SEARCH ? {...c, quantity:2} : c),
    },
  }));
  state.runner.credits = 12;
  const first = moveDistinctRunnerCardToGrip(state, MANTIS_SEARCH, []);
  const second = moveDistinctRunnerCardToGrip(state, MANTIS_SEARCH, [first]);
  const one = putRunnerCardOnTopOfStack(state,591);
  const two = putRunnerCardOnTopOfStack(state,597);
  for (const id of [one,two]) {
    state.cardInstances[id]!.faceup = false;
    state.cardInstances[id]!.rezzed = false;
  }
  return {state,first,second,one,two};
}

export const openMantisSearch = (state: GameState, source: string) =>
  apply(state,"runner",a=>a.type==="play_event" && a.source===source);

export function chooseMantisSearch(state: GameState, target: string) {
  const option = state.pendingChoice?.options.find(o => o.value === target && o.selectable !== false);
  if (!option) throw Error("missing native Mantis offer");
  return applyChoices(state,"runner",[option.id]);
}
