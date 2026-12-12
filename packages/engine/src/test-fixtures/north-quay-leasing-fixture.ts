import { createGameAfterSetup, getLegalActions, applyAction } from "../index";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type PlayerAction,
  type Side,
} from "@netgrid/shared";
import {
  moveCorpCardToHq,
  keepOnlyCorpHqCards,
} from "./mechanic-smoke-fixtures";

export const LEASING = 1227;
export const leasingDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[LEASING, 541, 523, 538, 449, 490, 491, 497].map((id) => ({
      id,
      quantity: 3,
    })),
  ],
};
export function offer(
  s: GameState,
  side: Side,
  p: (a: LegalAction) => boolean,
) {
  const action = getLegalActions(s, side).find(p);
  if (!action) throw Error(`Missing ${side} offer at ${s.timingPoint}`);
  return action;
}
export function apply(
  s: GameState,
  a: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  return result.state;
}
export function fixture(installed = true, rezzed = true, credits = 12) {
  let state = createGameAfterSetup({
    matchId: "north-quay-native",
    seed: "north-quay-native",
    corpDeck: leasingDeck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = moveCorpCardToHq(state, LEASING);
  keepOnlyCorpHqCards(state, [source]);
  state.corp.credits = credits;
  const before = structuredClone(state);
  if (installed) {
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.serverId === "new_remote",
      ),
    );
    if (rezzed)
      state = apply(
        state,
        offer(
          state,
          "corp",
          (a) => a.type === "rez_card" && a.source === source,
        ),
      );
  }
  return { state, source, before };
}
export function finishTurn(s: GameState, side: Side) {
  for (let n = 0; n < 20; n++) {
    const actions = getLegalActions(s, side);
    const end = actions.find((a) => a.type === "end_turn");
    if (end) return apply(s, end);
    const credit = actions.find((a) => a.type === "gain_credit");
    if (!credit) throw Error(`Cannot finish ${side} turn at ${s.timingPoint}`);
    s = apply(s, credit);
  }
  throw Error("Turn did not finish");
}
export function nextCorpTurn(s: GameState) {
  return finishTurn(finishTurn(s, "corp"), "runner");
}
export function withdraw(s: GameState, amount: number) {
  const choice = s.pendingChoice!;
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: choice.choiceId,
      selectedOptionIds: [choice.options.find((o) => o.value === amount)!.id],
    },
  );
}
export function mandatoryDraw(s: GameState) {
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
}
