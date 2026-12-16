import { createGameAfterSetup } from "../../../packages/engine/src/index";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import {
  installRunnerProgramForTest,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
import { enter } from "../ai-template/fixture";
export { apply, offer, assertReplay, finishRun } from "../lobe-yank/fixture";
export { enter } from "../ai-template/fixture";
const breakerIds = [227, 233, 282] as const;
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-c020-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...breakerIds.map((id) => ({ id, quantity: 1 })),
  ],
};
export function hecate(seed: string) {
  let s = createGameAfterSetup({
    seed,
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1020, quantity: 1 }],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const ice = putCorpIceOnServer(s, "hq", 1020);
  s.cardInstances[ice]!.faceup = true;
  s.cardInstances[ice]!.rezzed = true;
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 20;
  const [sentry, wall, code_gate] = breakerIds.map((id) =>
    installRunnerProgramForTest(s, id),
  ) as [string, string, string];
  return { s, ice, breakers: { sentry, wall, code_gate } };
}
export function findRoll(outcome: number) {
  for (let i = 0; i < 80; i++) {
    const f = hecate(`cm-c020-${i}`);
    const encounter = enter(f.s, f.ice);
    const raw = encounter.randomDrawRecords!.at(-1)!;
    const result = Math.floor(raw.value * 6) + 1;
    if (result === outcome) return { ...f, encounter };
  }
  throw Error(`native seeded C020 roll ${outcome} not found`);
}
export function subtypeFor(die: number) {
  return die <= 2 ? "sentry" : die <= 4 ? "wall" : "code_gate";
}
