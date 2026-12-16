import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerProgramForTest,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
import { enter } from "../ai-template/fixture";
export { apply, offer, assertReplay, finishRun } from "../lobe-yank/fixture";
export { enter } from "../ai-template/fixture";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r005-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 1042, quantity: 1 },
    { id: 233, quantity: 1 },
  ],
};
export function puzzle(
  iceDefinitionId = 449,
  withOther = false,
  runnerCredits = 20,
  seed = "cm-r005",
) {
  let s = createGameAfterSetup({
    seed,
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: iceDefinitionId, quantity: 1 },
      ],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const ice = putCorpIceOnServer(s, "hq", iceDefinitionId);
  s.cardInstances[ice]!.faceup = true;
  s.cardInstances[ice]!.rezzed = true;
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = runnerCredits;
  const source = installRunnerProgramForTest(s, 1042);
  const other = withOther ? installRunnerProgramForTest(s, 233) : undefined;
  return { s, ice, source, other, encounter: enter(s, ice) };
}
export function breakWith(s: GameState, source: string, index = 0) {
  return apply(
    s,
    offer(
      s,
      "runner",
      (a) =>
        a.type === "break_subroutine" &&
        a.source === source &&
        a.payload?.subroutineIndex === index,
    ),
  );
}
export function continueRun(s: GameState) {
  return apply(
    s,
    offer(s, "runner", (a) => a.type === "continue_run"),
  );
}
export function conversions(s: GameState) {
  return getLegalActions(s, "runner").filter(
    (a) =>
      a.payload?.runnerUtilityAbility === "convert_just_passed_ice_subtype",
  );
}
export function convertedWall() {
  const f = puzzle();
  const passed = continueRun(breakWith(f.encounter, f.source));
  const conversion = conversions(passed)[0];
  if (!conversion) throw Error("missing the true post-pass conversion");
  const converted = apply(passed, conversion);
  return { ...f, passed, converted };
}
