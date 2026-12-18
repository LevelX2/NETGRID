import { DEMO_DECKS } from "@netgrid/shared";
import { createGameAfterSetup } from "../index";
import {
  apply,
  drawRunnerCardsForTest,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "./mechanic-smoke-fixtures";

export const TRIBUNAL = 1317;
export function tribunalFixture(install: number[]) {
  let state = createGameAfterSetup({
    seed: "mw-tribunal-native",
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: TRIBUNAL, quantity: 1 }],
    },
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        ...[218, 240, 266, 357, 351, 1322].map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 40;
  const iceId = moveCorpCardToHq(state, TRIBUNAL);
  state = apply(
    state,
    "corp",
    (a) =>
      a.type === "install_card" &&
      a.source === iceId &&
      a.payload?.serverId === "rd",
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 60;
  state.runner.clicks = 7; // setup before the tested run fragment
  const ids = new Map<number, string>();
  for (const id of install) {
    const source = moveRunnerCardToGrip(state, id);
    state = apply(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    );
    ids.set(id, source);
  }
  drawRunnerCardsForTest(state, Math.max(0, 4 - state.runner.grip.length));
  return { state, iceId, ids };
}
