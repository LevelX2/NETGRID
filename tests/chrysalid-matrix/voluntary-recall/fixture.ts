import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  scoreCorpAgendaForTest,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c034-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 1034, quantity: 1 },
    { id: 1001, quantity: 1 },
  ],
};
export function ready({ clicks = 3, bp = 3, scored = true } = {}) {
  let state = createGameAfterSetup({ seed: "cm-c034", corpDeck });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = moveCorpCardToHq(state, 1034);
  const agenda = scored ? scoreCorpAgendaForTest(state, 1001) : undefined;
  state.corp.credits = 10;
  state.corp.clicks = clicks;
  state.corp.badPublicity = bp;
  return { state, source, agenda };
}
export function play(s: GameState, source: string) {
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "play_operation" && a.source === source),
  );
}
export function pick(s: GameState, amount: number) {
  return apply(
    s,
    offer(s, "corp", (a) => a.type === "resolve_choice"),
    {
      choiceId: s.pendingChoice!.choiceId,
      selectedOptionIds: [`amount_${amount}`],
    },
  );
}
export function paid() {
  const f = ready(),
    opened = play(f.state, f.source);
  return { ...f, opened, after: pick(opened, 1) };
}
