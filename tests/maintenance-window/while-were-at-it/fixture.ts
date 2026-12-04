import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
  putCorpRootInRemote,
  keepOnlyCorpHqCards,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply } from "../final-support/fixture";
export { apply, nativeInput } from "../final-support/fixture";

export function fixture(drawReplacement = false) {
  let state = createGameAfterSetup({
    seed: "while-were-at-it-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 696, quantity: 2 },
        { id: 659, quantity: 2 },
        { id: 671, quantity: 1 },
        { id: 674, quantity: 1 },
        { id: 29, quantity: 1 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  const source = moveCorpCardToHq(state, 696);
  keepOnlyCorpHqCards(state, [source]);
  const first = putCorpIceOnServer(state, "rd", 659);
  const second = putCorpRootInRemote(state, 671);
  for (const id of [first, second]) {
    state.cardInstances[id]!.maintenance = true;
    state.cardInstances[id]!.rezzed = true;
    state.cardInstances[id]!.faceup = true;
  }
  if (drawReplacement) {
    const group = putCorpRootInRemote(state, 29);
    state.cardInstances[group]!.rezzed = true;
    state.cardInstances[group]!.faceup = true;
  }
  state.corp.credits = 10;
  state.corp.clicks = 3;
  return { state, source, first, second };
}
export function operations(f: ReturnType<typeof fixture>) {
  return getLegalActions(f.state, "corp").filter(
    (a) => a.type === "play_operation" && a.source === f.source,
  );
}
