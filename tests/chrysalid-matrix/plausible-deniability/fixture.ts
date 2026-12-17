import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  moveCorpCardToArchives,
  moveRunnerCardCopyToGrip,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  choose,
  offer,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

export { apply, choose, offer, assertReplay };

export const dept = 1014;
export const sysopDef = 564;
export const frameUp = 167;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c014-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: dept, quantity: 1 },
    { id: sysopDef, quantity: 1 },
  ],
};
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-c014-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: frameUp, quantity: 1 }],
};
export function deptBoard(
  credits: number,
  rezDept = false,
  rezSysop = true,
  archiveSysop = false,
) {
  const matchId = `cm-c014-${credits}-${rezDept}-${rezSysop}-${archiveSysop}`;
  let s = createGameAfterSetup({
    seed: "cm-c014-" + credits + "-" + rezDept + "-" + rezSysop,
    matchId,
    corpDeck,
    runnerDeck,
  });
  s = apply(
    s,
    offer(s, "corp", (a) => a.type === "mandatory_draw"),
  );
  const source = putCorpRootInRemote(s, dept);
  const sysop = archiveSysop
    ? moveCorpCardToArchives(s, sysopDef, false)
    : putCorpRootInRemote(s, sysopDef);
  if (rezSysop && !archiveSysop)
    Object.assign(s.cardInstances[sysop]!, { faceup: true, rezzed: true });
  if (rezDept)
    Object.assign(s.cardInstances[source]!, { faceup: true, rezzed: true });
  s.corp.credits = credits;
  return { corpMain: s, source, sysop };
}

export function twoSuccessfulCentralRuns(base: GameState) {
  let state = toRunnerTurnFromCorpMain(base);
  state.runner.credits = 20;
  for (const dest of ["hq", "rd"]) {
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === dest,
      ),
    );
    for (let steps = 0; state.run && steps < 20; steps++) {
      const current = getLegalActions(state, state.activeSide);
      const next = current.find((a) =>
        [
          "continue_run",
          "access_card",
          "decline_trash",
          "decline_rez",
          "decline_agenda",
          "steal_agenda",
        ].includes(a.type),
      );
      if (!next)
        throw Error(
          "cannot close controlled central access: " +
            current.map((a) => a.type).join(","),
        );
      state = apply(state, next);
    }
    if (state.run) throw Error("controlled central run exhausted");
  }
  return state;
}
export function impending(credits: number, rezDept = false, rezSysop = true) {
  const d = deptBoard(credits, rezDept, rezSysop);
  let before = twoSuccessfulCentralRuns(d.corpMain);
  before.corp.badPublicity = 6;
  const prep = moveRunnerCardCopyToGrip(before, frameUp);
  const after = apply(
    before,
    offer(
      before,
      "runner",
      (a) => a.type === "play_event" && a.source === prep,
    ),
  );
  return { before, after, source: d.source, sysop: d.sysop };
}
