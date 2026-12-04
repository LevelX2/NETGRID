import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import type { GameState, Side } from "../../../packages/shared/src/index";
import { CARD_DEFINITIONS_BY_ID } from "../../../packages/engine/src/card-definitions";
import { effectiveIceRunSubroutines } from "../../../packages/engine/src/game/run/effective-ice-run-subroutines";
import {
  addCorpCardToHqForTest,
  addRezzedCorpIceForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  fixture as muleFixture,
  corpDeck,
  runnerDeck,
  offer,
  apply,
} from "../mule/fixture";

export { offer, apply, choose, assertReplay, corpDeck } from "../mule/fixture";
export function scored(state: GameState, copies = 1, side: Side = "corp") {
  return Array.from({ length: copies }, (_, i) => {
    const id = addCorpCardToHqForTest(state, 702, "borrowed-" + side + i);
    state.corp.hq = state.corp.hq.filter((c) => c !== id);
    state[side].scoreArea.push(id);
    Object.assign(state.cardInstances[id]!, {
      controller: side,
      faceup: true,
      zone: { side, zone: "scoreArea" },
    });
    return id;
  });
}
export function encounterFixture(
  copies = 1,
  strain = 0,
  programs: number[] = [266],
) {
  const f = muleFixture(programs);
  const state = f.before;
  const sources = scored(state, copies);
  state.cardInstances[f.ice]!.counters = { strain };
  return { state, ice: f.ice, sources };
}
export function repairFixture(iceDefinitionId = 691) {
  let state = createGameAfterSetup({
    seed: "borrowed-repair",
    corpDeck,
    runnerDeck,
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 20;
  const sources = scored(state);
  const ice = addRezzedCorpIceForTest(state, iceDefinitionId, "hq", "repair");
  const other = addRezzedCorpIceForTest(state, 691, "rd", "repair-other");
  state.cardInstances[ice]!.counters = { strain: 3, power: 2 };
  state.cardInstances[other]!.counters = { strain: 1 };
  return { state, ice, other, sources };
}
export function repairs(state: GameState) {
  return getLegalActions(state, "corp").filter(
    (a) =>
      a.type === "activated_card_ability" &&
      a.payload?.cardImplementationAbilityKey === "repair_ice_strain",
  );
}
export function subs(state: GameState, ice = state.run!.encounteredIceId!) {
  return effectiveIceRunSubroutines(
    state,
    ice,
    CARD_DEFINITIONS_BY_ID[state.cardInstances[ice]!.definitionId]!,
  );
}
