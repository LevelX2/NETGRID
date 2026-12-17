import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  offer,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";
export const mediaWipe = 1031;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-media-wipe-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: mediaWipe, quantity: 1 },
    { id: 446, quantity: 1 },
  ],
};
export function mediaWipeFixture({
  credits = 6,
  drawPile = 2,
  main = false,
  empty = false,
} = {}) {
  const matchId = `cm-media-wipe-${credits}-${drawPile}-${main}-${empty}`;
  let state = createGameAfterSetup({
    seed: "cm-media-wipe",
    matchId,
    corpDeck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  if (main)
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
  const source = moveCorpCardToHq(state, mediaWipe);
  const ice = putCorpIceOnServer(state, "hq", 446);
  state.corp.credits = credits;
  if (!empty) {
    state.purgeableRunnerVirusCounters = { corp: { skivviss: 2, thought: 1 } };
    state.cardInstances[ice]!.counters = { virus: 1 };
  }
  for (const id of state.corp.rd.slice(drawPile)) {
    state.corp.rd = state.corp.rd.filter((c) => c !== id);
    state.corp.archives.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "archives" };
  }
  return { state, source, ice };
}
export function wipe(state: GameState, source: string) {
  return apply(
    state,
    offer(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === source,
    ),
  );
}
export function remove(state: GameState, ...ids: string[]) {
  return apply(
    state,
    offer(state, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: ids,
    },
  );
}
