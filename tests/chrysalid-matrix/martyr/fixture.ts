import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-martyr-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: 1047, quantity: 1 },
    { id: 278, quantity: 1 },
  ],
};
export function fixture() {
  let s = createGameAfterSetup({
    seed: "cm-martyr",
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 435, quantity: 1 }],
    },
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const ice = putCorpIceOnServer(s, "hq", 435);
  s = toRunnerTurnFromCorpMain(s);
  s.corp.credits = 20;
  s.runner.credits = 15;
  const martyr = moveRunnerCardToGrip(s, 1047);
  s = apply(
    s,
    offer(s, "runner", (a) => a.type === "install_card" && a.source === martyr),
  );
  const other = installRunnerProgramForTest(s, 278);
  return { s, ice, martyr, other };
}
export function approach(s: GameState, ice: string) {
  s = apply(
    s,
    offer(
      s,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  for (let i = 0; i < 10; i++) {
    if (s.timingPoint === "run.encounter_ice") return s;
    const actions = getLegalActions(s, s.activeSide);
    const a =
      actions.find((a) => a.type === "rez_ice" && a.source === ice) ??
      actions.find((a) => ["continue_run", "decline_rez"].includes(a.type));
    if (!a) throw Error("encounter did not proceed");
    s = apply(s, a);
  }
  throw Error("failed encounter");
}
export function finish(s: GameState) {
  for (let i = 0; i < 40 && s.run; i++) {
    const a = getLegalActions(s, s.activeSide).find((a) =>
      [
        "decline_rez",
        "continue_run",
        "access_card",
        "decline_trash",
        "steal_agenda",
      ].includes(a.type),
    );
    if (!a) throw Error("run did not proceed");
    s = apply(s, a);
  }
  if (s.run) throw Error("run did not finish");
  return s;
}
