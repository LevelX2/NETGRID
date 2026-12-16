import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-c013-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[678, 1044, 1053].map((id) => ({ id, quantity: 1 })),
  ],
};
export function wordCorp(rezzed = true) {
  let s = createGameAfterSetup({
    seed: "cm-c013",
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1013, quantity: 2 }],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  s.corp.credits = 15;
  const source = moveCorpCardToHq(s, 1013);
  const duplicate = Object.values(s.cardInstances).find(
    (c) => c.definitionId === 1013 && c.instanceId !== source,
  )!.instanceId;
  s = apply(
    s,
    offer(
      s,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === "new_remote",
    ),
  );
  if (rezzed)
    s = apply(
      s,
      offer(s, "corp", (a) => a.type === "rez_card" && a.source === source),
    );
  return { s, source, duplicate };
}
export function wordRunner(rezzed: boolean, tags: number, credits: number) {
  const f = wordCorp(rezzed);
  const s = toRunnerTurnFromCorpMain(f.s);
  s.runner.tags = tags;
  s.runner.credits = credits;
  const resource = moveRunnerCardToGrip(s, 678);
  const program = moveRunnerCardToGrip(s, 1044);
  const hardware = moveRunnerCardToGrip(s, 1053);
  return { ...f, s, resource, program, hardware };
}
export const install = (s: GameState, target: string) =>
  offer(s, "runner", (a) => a.type === "install_card" && a.source === target);
