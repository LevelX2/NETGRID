import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpRootInRemote,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offered, nativeInput } from "../final-support/fixture";
export { apply, offered, nativeInput };

export function fixture(hand = [589, 671, 626]) {
  let state = createGameAfterSetup({
    seed: "made-to-measure-blueprint",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: 697, quantity: 3 },
        { id: 671, quantity: 3 },
        { id: 626, quantity: 3 },
        { id: 652, quantity: 3 },
        { id: 672, quantity: 3 },
        { id: 667, quantity: 3 },
        { id: 29, quantity: 3 },
      ],
    },
  });
  state = apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "mandatory_draw")!,
  );
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
  state.corp.credits = 20;
  const agenda = putCorpRootInRemote(state, 697);
  state.cardInstances[agenda]!.advancementCounters = 4;
  putCorpIceOnServer(state, "hq", 590);
  const cards = hand.map((id) => moveCorpCardToHq(state, id));
  state.corp.clicks = 0;
  const before = structuredClone(state);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "score_agenda" && a.source === agenda,
    ),
  );
  return { before, state, agenda, cards };
}
