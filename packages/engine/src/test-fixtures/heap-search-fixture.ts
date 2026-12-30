import { createGameAfterSetup } from "../index";
import {
  apply, applyChoices, ONR_V1_9_11_HIDDEN_ZONE_WIP_CORP_DECK,
  ONR_V1_9_11_HIDDEN_ZONE_WIP_RUNNER_DECK, toRunnerTurn,
} from "./mechanic-smoke-fixtures";
import { moveDistinctRunnerCardToGrip } from "./spare-part-memory-fixture";
import { removeFromAllZones } from "../game/state/zone-mutation";
import type { GameState } from "@netgrid/shared";

export const HEAP_SEARCH_PILOTS = [
  { definition: 299, filter: "program", price: 0, targets: [591, 597] },
  { definition: 301, filter: "any_card", price: 2, targets: [591, 595] },
] as const;

/** Synthetic initial public Heap; source plays and later moves run through native actions. */
export function heapSearchFixture(pilot: (typeof HEAP_SEARCH_PILOTS)[number]) {
  const state = toRunnerTurn(createGameAfterSetup({
    seed: `heap-search-${pilot.definition}`,
    corpDeck: ONR_V1_9_11_HIDDEN_ZONE_WIP_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_9_11_HIDDEN_ZONE_WIP_RUNNER_DECK,
      cards: ONR_V1_9_11_HIDDEN_ZONE_WIP_RUNNER_DECK.cards.map(c =>
        c.id === pilot.definition ? { ...c, quantity: 2 } : c),
    },
  }));
  state.runner.credits = 12;
  const first = moveDistinctRunnerCardToGrip(state, pilot.definition, []);
  const second = moveDistinctRunnerCardToGrip(state, pilot.definition, [first]);
  const toHeap = (definitionId: number, excluded: string[]) => {
    const id = moveDistinctRunnerCardToGrip(state, definitionId, excluded);
    removeFromAllZones(state,id);
    state.runner.heap.push(id);
    Object.assign(state.cardInstances[id]!, { zone: {side:"runner",zone:"heap"}, faceup:true, rezzed:false });
    return id;
  };
  const one = toHeap(pilot.targets[0], []);
  const two = toHeap(pilot.targets[1], [one]);
  const nonProgram = toHeap(595, [one,two]);
  return {state,first,second,one,two,nonProgram};
}

export const openHeapSearch = (state: GameState, source: string) =>
  apply(state,"runner",a=>a.type==="play_event" && a.source===source);

export function chooseHeapSearch(state: GameState, target: string) {
  const option = state.pendingChoice?.options.find(o => o.value === target && o.selectable !== false);
  if (!option) throw Error("missing native Heap search offer");
  return applyChoices(state,"runner",[option.id]);
}
