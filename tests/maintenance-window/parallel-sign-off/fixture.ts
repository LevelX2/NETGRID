import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardCopyToHq,
  keepOnlyCorpHqCards,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offered } from "../final-support/fixture";
export { apply, offered, nativeInput } from "../final-support/fixture";

export const CARD = 720;
export const AGENDA = 426;
export const BANK = 546;

export function fixture(twoBanks = false) {
  let state = createGameAfterSetup({
    seed: "parallel-sign-off",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: CARD, quantity: 2 },
        { id: AGENDA, quantity: 1 },
        { id: BANK, quantity: 2 },
      ],
    },
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  keepOnlyCorpHqCards(state, []);
  state.corp.credits = 12;
  const source = moveCorpCardCopyToHq(state, CARD);
  const copy = moveCorpCardCopyToHq(state, CARD);
  const first = moveCorpCardCopyToHq(state, twoBanks ? BANK : AGENDA);
  const second = moveCorpCardCopyToHq(state, BANK);
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === first &&
        a.payload?.serverId === "new_remote",
    ),
  );
  state = apply(
    state,
    offered(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === second &&
        a.payload?.serverId === "new_remote",
    ),
  );
  return { state, source, copy, first, second };
}
export function play(state: GameState, source: string) {
  return apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "play_operation" && a.source === source,
    ),
  );
}
export function distribute(
  state: GameState,
  first: string,
  second: string,
  firstAmount = 2,
) {
  const option = state.pendingChoice!.options.find((o) => {
    const values = String(o.value).split("|");
    return (
      values.includes(`${first}:${firstAmount}`) &&
      values.includes(`${second}:${3 - firstAmount}`)
    );
  });
  if (!option) throw Error("Missing exact 2:1 option");
  return apply(
    state,
    getLegalActions(state, "corp").find((a) => a.type === "resolve_choice")!,
    { choiceId: state.pendingChoice!.choiceId, selectedOptionIds: [option.id] },
  );
}
