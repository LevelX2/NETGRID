import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r032-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1069, quantity: 1 }],
};
export function ready(bp = 3) {
  let state = createGameAfterSetup({ seed: "cm-r032", runnerDeck });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 10;
  state.corp.badPublicity = bp;
  const source = moveRunnerCardToGrip(state, 1069);
  return { state, source, opened: play(state, source) };
}
export function play(s: GameState, source: string) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "play_event" && a.source === source),
  );
}
export function pick(s: GameState, amount: number) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "resolve_choice"),
    {
      choiceId: s.pendingChoice!.choiceId,
      selectedOptionIds: [`amount_${amount}`],
    },
  );
}
export function paid() {
  const f = ready();
  return { ...f, after: pick(f.opened, 2) };
}
