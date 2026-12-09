import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../repair-reactive-group/fixture";
export {
  apply,
  offer,
  choose,
  chooseCards,
  assertReplay,
} from "../repair-reactive-group/fixture";
export { trimRd } from "../shift-planner/fixture";

export function fixture(
  spg = false,
  extraRunnerCards: readonly number[] = [],
  extraCorpCards: readonly number[] = [],
) {
  let state = createGameAfterSetup({
    seed: "system-housekeeping",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 684, quantity: 2 },
        { id: 29, quantity: 1 },
        { id: 658, quantity: 2 },
        { id: 6, quantity: 1 },
        { id: 91, quantity: 1 },
        ...extraCorpCards.map((id) => ({ id, quantity: 1 })),
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 367, quantity: 1 },
        ...extraRunnerCards.map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 20;
  const source = moveCorpCardToHq(state, 684);
  const ice = putCorpIceOnServer(state, "hq", 658);
  if (spg) {
    const id = moveCorpCardToHq(state, 29);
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
  }
  state.corp.clicks = 3;
  return { state, source, ice };
}
export function operation(
  state: GameState,
  source: string,
  mode = "draw_bottom",
  target?: string,
) {
  return offer(
    state,
    "corp",
    (a) =>
      a.type === "play_operation" &&
      a.source === source &&
      a.payload?.virusHandMode === mode &&
      (target === undefined ||
        a.payload.virusLocationKind === target ||
        a.payload.targetServerId === target ||
        a.payload.targetCardId === target),
  );
}
