import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  keepOnlyCorpHqCards,
  moveCorpCardCopyToHq,
  putCorpRootInRemote,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offered } from "../../maintenance-window/final-support/fixture";
export {
  apply,
  offered,
  nativeInput,
} from "../../maintenance-window/final-support/fixture";
export const CARD = 1018;
export function fixture(installed = true, targetDefinition = 426) {
  let state = createGameAfterSetup({
    seed: "berlin-city-grid",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[
          CARD,
          426,
          524,
          534,
          535,
          635,
          572,
          573,
          586,
          722,
          118,
          569,
          79,
        ].map((id) => ({ id, quantity: 3 })),
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  keepOnlyCorpHqCards(state, []);
  state.corp.credits = 30;
  const target = putCorpRootInRemote(state, targetDefinition);
  const source = moveCorpCardCopyToHq(state, CARD);
  if (installed)
    state = apply(
      state,
      offered(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.serverId === "r1",
      ),
    );
  state.corp.clicks = 3;
  state.corp.credits = 12;
  return { state, source, target };
}
export function localIce(state: GameState, rezzed = false) {
  const id = putCorpIceOnServer(state, "r1", 635);
  state.cardInstances[id]!.rezzed = rezzed;
  state.cardInstances[id]!.faceup = rezzed;
  return id;
}
export function activate(state: GameState, source: string, sacrifice: string) {
  return apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "activated_card_ability" &&
        a.source === source &&
        a.payload?.sacrificeCardId === sacrifice,
    ),
  );
}
export function place(state: GameState, target: string) {
  const choice = state.pendingChoice!;
  const option = choice.options.find((o) => o.value === target + ":1");
  if (!option) throw Error("missing target");
  return apply(
    state,
    offered(state, "corp", (a) => a.type === "resolve_choice"),
    { choiceId: choice.choiceId, selectedOptionIds: [option.id] },
  );
}
