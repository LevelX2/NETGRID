import { DEMO_DECKS } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import {
  apply, moveCorpCardCopyToHq, moveRunnerCardToGrip, toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";

export const MOBIUS = 1318;

export function mobiusFixture(copies: number, withBreaker = true) {
  let state = createGameAfterSetup({
    seed: `mw-mobius-${copies}`,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: MOBIUS, quantity: copies },
      ],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 226, quantity: 1 }],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 60;
  while (
    state.corp.hq.filter(
      (id) => state.cardInstances[id]?.definitionId === MOBIUS,
    ).length < copies
  )
    moveCorpCardCopyToHq(state, MOBIUS);
  const iceIds = state.corp.hq.filter(
    (id) => state.cardInstances[id]?.definitionId === MOBIUS,
  );
  for (const id of iceIds) {
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === id &&
        a.payload?.serverId === "rd",
    );
  }
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 50;
  if (!withBreaker) return { state, iceIds };
  const breaker = moveRunnerCardToGrip(state, 226);
  state = apply(
    state,
    "runner",
    (a) => a.type === "install_card" && a.source === breaker,
  );
  return { state, iceIds };
}
