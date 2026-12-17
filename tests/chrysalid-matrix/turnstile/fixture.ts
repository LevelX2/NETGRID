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
  id: "cm-c022-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...breakerIds.map((id) => ({ id, quantity: 1 })),
  ],
};
export function turnstile(rezzed = true, seed = "cm-c022") {
  let s = createGameAfterSetup({
    seed,
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1022, quantity: 1 }],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const ice = putCorpIceOnServer(s, "hq", 1022);
  s.cardInstances[ice]!.faceup = rezzed;
  s.cardInstances[ice]!.rezzed = rezzed;
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 20;
  const [sentry, wall, code_gate] = breakerIds.map((id) =>
    installRunnerProgramForTest(s, id),
  ) as [string, string, string];
  return { s, ice, breakers: { sentry, wall, code_gate } };
}
export function brokenPass() {
  const f = turnstile();
  const encounter = enter(f.s, f.ice);
  const broken = apply(
    encounter,
    offer(
      encounter,
      "runner",
      (a) => a.type === "break_subroutine" && a.source === f.breakers.code_gate,
    ),
  );
  const passed = apply(
    broken,
    offer(broken, "runner", (a) => a.type === "continue_run"),
  );
  return { ...f, encounter, broken, passed };
}
