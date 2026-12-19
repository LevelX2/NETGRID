import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardCopyToHq,
  keepOnlyCorpHqCards,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offered } from "../final-support/fixture";
import { refillBasicAdvanceCreditBank } from "../../../packages/engine/src/mechanics/corp-development";
import { cardCounter } from "../../../packages/engine/src/game/state/turn-flags-counters";
export { apply, offered, nativeInput } from "../final-support/fixture";
export const CARD = 722;
export const AGENDA = 426;
export const BANK = 546;
export const ON_CALL = 656;

export function fundedAdvanceSource(state: GameState) {
  const source = putCorpRootInRemote(state, 721);
  Object.assign(state.cardInstances[source]!, { rezzed: true, faceup: true });
  const refill = refillBasicAdvanceCreditBank(state, source);
  if (!refill) throw Error("Advance credit bank was not funded");
  return {
    before: refill.remainingCounters,
    balance: (current: GameState) => cardCounter(current, source, "bit"),
  };
}

export function fixture(
  copies = 2,
  targetDefinitionId = AGENDA,
  rezzed = true,
) {
  let state = createGameAfterSetup({
    seed: "prefabrication-line",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: CARD, quantity: 3 },
        { id: AGENDA, quantity: 2 },
        { id: BANK, quantity: 2 },
        { id: ON_CALL, quantity: 1 },
        { id: 720, quantity: 1 },
        { id: 721, quantity: 1 },
        { id: 71, quantity: 1 },
        { id: 560, quantity: 1 },
        { id: 559, quantity: 1 },
        { id: 635, quantity: 1 },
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
  const target = putCorpRootInRemote(state, targetDefinitionId);
  const sources = Array.from({ length: copies }, () =>
    moveCorpCardCopyToHq(state, CARD),
  );
  for (const source of sources) {
    state.corp.clicks = 3;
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
    if (rezzed)
      state = apply(
        state,
        offered(
          state,
          "corp",
          (a) => a.type === "rez_card" && a.source === source,
        ),
      );
  }
  state.corp.clicks = 3;
  state.corp.credits = 10;
  return { state, target, sources };
}

export function advance(state: GameState, target: string) {
  return apply(
    state,
    offered(
      state,
      "corp",
      (a) => a.type === "advance_card" && a.source === target,
    ),
  );
}
export function choose(state: GameState, option: "pay" | "decline") {
  return apply(
    state,
    offered(state, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: state.pendingChoice!.choiceId,
      selectedOptionIds: [option],
    },
  );
}
