import { settlePublicInstallations } from "../../../packages/engine/src/game/state/public-installation";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import type { GameState } from "../../../packages/shared/src/index";
import {
  addRezzedCorpRootForTest,
  addRezzedCorpIceForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  corpDeck as baseDeck,
  runnerDeck,
  offer,
  apply,
} from "../mule/fixture";
export { offer, apply, assertReplay } from "../mule/fixture";

export const corpDeck = {
  ...baseDeck,
  id: "mara-voss-corp",
  cards: [...baseDeck.cards, { id: 708, quantity: 1 }],
};
export function fixture(sameFort = false) {
  let state = createGameAfterSetup({ seed: "mara-voss", corpDeck, runnerDeck });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 20;
  const source = addRezzedCorpRootForTest(state, 708, "r1", "mara");
  const ice = addRezzedCorpIceForTest(state, 658, "hq", "mara-ice");
  const other = addRezzedCorpIceForTest(
    state,
    491,
    sameFort ? "hq" : "rd",
    "mara-other",
  );
  const untouched = addRezzedCorpIceForTest(
    state,
    691,
    "archives",
    "mara-untouched",
  );
  state.cardInstances[ice]!.counters = { strain: 3, power: 2 };
  state.cardInstances[other]!.counters = { strain: 1 };
  state.cardInstances[untouched]!.counters = { strain: 2 };
  settlePublicInstallations(state);
  return { state, source, ice, other, untouched };
}
export function repairs(state: GameState, source: string) {
  return getLegalActions(state, "corp").filter(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.cardImplementationAbilityKey === "repair_ice_strain",
  );
}
export function selection(state: GameState, source: string, ids: string[]) {
  const sorted = [...ids].sort();
  const action = repairs(state, source).find(
    (a) =>
      a.payload?.targetCardId === sorted[0] &&
      a.payload?.iceCounterSecondTargetId === sorted[1],
  );
  if (!action) throw Error("missing repair selection " + sorted.join(","));
  return action;
}
