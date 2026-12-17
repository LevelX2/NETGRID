import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r002-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[1039, 357, 266].map((id) => ({ id, quantity: 1 })),
  ],
};
export function start(seed = "cm-r002") {
  let before = createGameAfterSetup({ seed, runnerDeck });
  before = apply(
    before,
    offer(before, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = installRunnerProgramForTest(before, 1039);
  const hardware = moveRunnerCardToGrip(before, 357);
  const program = moveRunnerCardToGrip(before, 266);
  before.runner.credits = 0;
  const awaiting = toRunnerTurnFromCorpMain(before);
  return { before, source, hardware, program, awaiting };
}
export function choose(s: GameState, id: "roll" | "decline") {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "resolve_choice"),
    { choiceId: s.pendingChoice!.choiceId, selectedOptionIds: [id] },
  );
}
export function earned() {
  for (let index = 0; index < 32; index++) {
    const f = start(`cm-r002-reserve-${index}`),
      after = choose(f.awaiting, "roll");
    if ((after.cardInstances[f.source]?.counters?.bit ?? 0) >= 2)
      return { ...f, after };
  }
  throw Error("Fixture did not see a 2+ hardware reserve");
}
