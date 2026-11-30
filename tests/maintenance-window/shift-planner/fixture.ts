import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { moveCorpCardToHq } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../repair-reactive-group/fixture";
export {
  apply,
  assertReplay,
  choose,
  chooseCards,
  offer,
  runRemote,
  toRunner,
} from "../repair-reactive-group/fixture";

export function fixture(spg = false) {
  let state = createGameAfterSetup({
    seed: "shift-planner-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 683, quantity: 2 },
        { id: 29, quantity: 1 },
        { id: 635, quantity: 1 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 20;
  state.corp.clicks = 6; // Explicit bounded setup budget.
  const installed: string[] = [];
  for (const definitionId of [683, ...(spg ? [29] : [])]) {
    const id = moveCorpCardToHq(state, definitionId);
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === id &&
          a.payload?.serverId === "new_remote",
      ),
    );
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "rez_card" && a.source === id),
    );
    installed.push(id);
  }
  state.corp.clicks = 3;
  return { state, source: installed[0]! };
}

export function activation(state: GameState, source: string) {
  return offer(
    state,
    "corp",
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
}
export function hasActivation(state: GameState, source: string) {
  return getLegalActions(state, "corp").some(
    (a) => a.type === "activated_card_ability" && a.source === source,
  );
}
export function trimRd(state: GameState, count: number) {
  for (const id of state.corp.rd.splice(count)) {
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
    state.cardInstances[id]!.faceup = false;
  }
}
