import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerProgramForTest,
  installRunnerResourceForTest,
  moveRunnerCardCopyToGrip,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r020-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 1057, quantity: 2 },
    ...[266, 259, 248, 237, 357].map((id) => ({ id, quantity: 1 })),
  ],
};
export function club({
  seed = "cm-r020",
  copies = 1,
  installedPrograms = false,
}: {
  seed?: string;
  copies?: 1 | 2;
  installedPrograms?: boolean;
} = {}) {
  let before = createGameAfterSetup({ seed, runnerDeck });
  before = apply(
    before,
    offer(before, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = installRunnerResourceForTest(before, 1057);
  if (copies === 2) {
    const next = moveRunnerCardCopyToGrip(before, 1057);
    removeFromAllZones(before, next);
    before.runner.rig.resources.push(next);
    Object.assign(before.cardInstances[next]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "runner", zone: "rig" },
    });
  }
  const sample = [266, 259, 248, 237].map((id, i) =>
    i === 0 && installedPrograms
      ? installRunnerProgramForTest(before, id)
      : moveRunnerCardToGrip(before, id),
  );
  const hardware = moveRunnerCardToGrip(before, 357);
  before.runner.credits = 15;
  const runner = toRunnerTurnFromCorpMain(before);
  return { before, runner, source, sample, hardware };
}
export function buy(s: GameState, source: string) {
  return apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "activated_card_ability" && a.source === source,
    ),
  );
}
export function end(s: GameState) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "end_turn"),
  );
}
export function returnProgram(s: GameState, id: string) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "resolve_choice"),
    { choiceId: s.pendingChoice!.choiceId, selectedOptionIds: [id] },
  );
}
export function rolledOne() {
  for (let i = 0; i < 30; i++) {
    const f = club({ seed: `cm-r020-end-${i}`, installedPrograms: true });
    const rolled = end(f.runner);
    if (rolled.pendingChoice?.source === "runner_end.program_return_roll")
      return { ...f, rolled, after: returnProgram(rolled, f.sample[0]!) };
  }
  throw Error("No deterministic fixture produced a 1");
}
