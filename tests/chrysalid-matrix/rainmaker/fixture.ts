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
  id: "cm-r006-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1043, quantity: 1 }],
};
export function rainmaker(targetDef = 435, otherDef = 72) {
  let s = createGameAfterSetup({
    seed: "cm-r006",
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[...new Set([targetDef, otherDef, 93, 449])].map((id) => ({
          id,
          quantity: 1,
        })),
      ],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const ice = putCorpIceOnServer(s, "hq", targetDef);
  const other = putCorpIceOnServer(s, "rd", otherDef);
  const hidden = putCorpIceOnServer(s, "archives", 93);
  for (const id of [ice, other]) {
    s.cardInstances[id]!.faceup = true;
    s.cardInstances[id]!.rezzed = true;
  }
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 20;
  const source = installRunnerProgramForTest(s, 1043);
  return { s, ice, other, hidden, source };
}
export function choices(s: GameState, source: string) {
  return getLegalActions(s, "runner").filter(
    (a) =>
      a.source === source &&
      a.payload?.runnerAbility === "change_icebreaker_subtype",
  );
}
export function choice(
  s: GameState,
  source: string,
  target: string,
  keyword: string,
) {
  return offer(
    s,
    "runner",
    (a) =>
      a.source === source &&
      a.payload?.runnerAbility === "change_icebreaker_subtype" &&
      a.payload?.targetCardId === target &&
      a.payload?.selectedSubtype === keyword,
  );
}
export function breaks(s: GameState, source: string) {
  return getLegalActions(s, "runner").filter(
    (a) => a.type === "break_subroutine" && a.source === source,
  );
}
export function selectedKiller() {
  const f = rainmaker();
  const encounter = enter(f.s, f.ice);
  const selected = apply(
    encounter,
    choice(encounter, f.source, f.ice, "killer"),
  );
  return { ...f, encounter, selected };
}
