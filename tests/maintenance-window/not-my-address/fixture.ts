import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
  encounterIce,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRezzedCorpRootForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  offer,
  choose,
  chooseValue,
  fire,
} from "../repair-reactive-group/fixture";
export {
  apply,
  offer,
  choose,
  chooseValue,
  assertReplay,
} from "../repair-reactive-group/fixture";

export const definitionId = 1226;
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: definitionId, quantity: 3 },
    { id: 734, quantity: 2 }, { id: 678, quantity: 3 },
  ],
};

export function fixture(copies = 1, city = false, cardId = definitionId) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      matchId: "not-my-address-native",
      seed: "not-my-address-native",
      runnerDeck,
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards,
          { id: 461, quantity: 3 },
          { id: 525, quantity: 1 },
          { id: 663, quantity: 1 },
          { id: 495, quantity: 1 },
          { id: 519, quantity: 1 },
        ],
      },
    }),
  );
  state.runner.credits = 20;
  state.corp.credits = 20;
  state.runner.clicks = 8; // Bounded setup budget; installation itself is native.
  state.traceRulesProfile = "modern_open";
  if (city) addRezzedCorpRootForTest(state, 525, "r1", "address_draw_tax");
  const sources: string[] = [];
  for (let n = 0; n < copies; n++) {
    const source = moveRunnerCardCopyToGrip(state, cardId);
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      ),
    );
    sources.push(source);
  }
  return { state, sources };
}

export function hunter(state: GameState) {
  putCorpIceOnServer(state, "hq", 461);
  state = fire(encounterIce(state, "hq", 461));
  return chooseValue(chooseValue(state, 0), 0);
}

export function avoid(state: GameState, source: string) {
  const option = state.pendingChoice?.options.find(
    (o) => o.metadata?.sourceCardInstanceId === source,
  );
  if (!option) throw Error("not_my_address_avoidance_missing");
  return choose(state, option.id);
}
