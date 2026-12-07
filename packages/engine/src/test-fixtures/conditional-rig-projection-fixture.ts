import { createGameAfterSetup } from "../game/create-game";
import { DEMO_DECKS } from "@netgrid/shared";
import {
  apply,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "./mechanic-smoke-fixtures";

/** Controlled current-rules board; all Runner installations are native. */
export function conditionalRigProjectionFixture(
  strain = 1,
  copies = 1,
  withBreaker = true,
) {
  const runnerDeck = {
    ...DEMO_DECKS.demo_runner_001,
    cards: [
      ...DEMO_DECKS.demo_runner_001.cards,
      { id: 713, quantity: 2 },
      { id: 710, quantity: 1 },
      { id: 711, quantity: 1 },
    ],
  };
  const corpDeck = {
    ...DEMO_DECKS.demo_corp_001,
    cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 703, quantity: 1 }],
  };
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: `conditional-rig-${strain}-${copies}`,
      runnerDeck,
      corpDeck,
    }),
  );
  state.runner.credits = 40;
  state.runner.clicks = 12;
  for (const definition of [
    ...(withBreaker ? [710] : []),
    ...Array.from({ length: copies }, () => 713),
  ]) {
    const id = moveRunnerCardCopyToGrip(state, definition);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === id,
    );
  }
  const iceId = putCorpIceOnServer(state, "hq", 703);
  state.cardInstances[iceId]!.faceup = true;
  state.cardInstances[iceId]!.rezzed = true;
  state.cardInstances[iceId]!.counters = { strain };
  const targetId = moveRunnerCardCopyToGrip(state, 711);
  return { state, targetId, iceId, runnerDeck, corpDeck };
}
