import { createGameAfterSetup } from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type Side,
} from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r034-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1071, quantity: 1 }],
};
export function exposure({
  prevent = false,
  known = false,
}: { prevent?: boolean; known?: boolean } = {}) {
  let s = createGameAfterSetup({
    seed: "cm-r034",
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[1001, 114, 449, 435, 491].map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const contents = putCorpRootInRemote(s, 1001);
  const inner = putCorpIceOnServer(s, "r1", 449);
  const outer = putCorpIceOnServer(s, "r1", 435);
  const other = putCorpIceOnServer(s, "rd", 491);
  if (known) {
    s.cardInstances[outer]!.faceup = true;
    s.cardInstances[outer]!.rezzed = true;
  }
  const preventer = prevent ? putCorpRootInRemote(s, 114) : undefined;
  if (preventer) {
    s.cardInstances[preventer]!.faceup = true;
    s.cardInstances[preventer]!.rezzed = true;
  }
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 10;
  s.corp.credits = 10;
  const source = moveRunnerCardToGrip(s, 1071);
  const opened = apply(
    s,
    offer(s, "runner", (a) => a.source === source && a.type === "play_event"),
  );
  return { s, source, contents, inner, outer, other, opened, preventer };
}
export function choose(s: GameState, side: Side, id: string) {
  return apply(
    s,
    offer(s, side, (a) => a.type === "resolve_choice"),
    { choiceId: s.pendingChoice!.choiceId, selectedOptionIds: [id] },
  );
}
export function exposed() {
  const f = exposure();
  return { ...f, after: choose(f.opened, "runner", "fort_r1") };
}
