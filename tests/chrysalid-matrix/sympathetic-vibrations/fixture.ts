import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToArchives,
  keepOnlyCorpArchivesCards,
  moveRunnerCardCopyToGrip,
  putCorpIceCopyOnServer,
  putCorpIceOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer } from "../lobe-yank/fixture";
import { finishRun } from "../lobe-yank/fixture";
export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export { choose } from "../../maintenance-window/repair-reactive-group/fixture";

export const corpVibrationsDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-r033-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 1025, quantity: 3 },
    { id: 1026, quantity: 1 },
    { id: 19, quantity: 1 },
  ],
};
export const runnerVibrationsDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-r033-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 1070, quantity: 1 }],
};

export function vibrations({
  credits = 7,
  copies = 2,
  hq = true,
  remote = false,
  zeroCostTarget = false,
  scrapEater = false,
} = {}) {
  let state = createGameAfterSetup({
    seed: "cm-r033",
    corpDeck: scrapEater
      ? {
          ...corpVibrationsDeck,
          cards: [
            ...corpVibrationsDeck.cards,
            { id: 1319, quantity: 3 },
            ...[1317, 1318, 457, 449].map((id) => ({ id, quantity: 1 })),
          ],
        }
      : corpVibrationsDeck,
    runnerDeck: runnerVibrationsDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const agenda = remote ? putCorpRootInRemote(state, 588) : undefined;
  if (agenda) {
    state.cardInstances[agenda]!.faceup = true;
    state.cardInstances[agenda]!.advancementCounters = 3;
    state.corpBonusAgendaPoints = 6;
  }
  const defendedFort = remote ? "r1" : "rd";
  // Move two copies to R&D without the helper accidentally selecting the first copy again.
  const named = scrapEater ? 1319 : 1025;
  const rd = putCorpIceOnServer(state, defendedFort, named);
  const archives = putCorpIceCopyOnServer(state, defendedFort, named);
  const concealed = putCorpIceCopyOnServer(state, defendedFort, named);
  if (remote) {
    removeFromAllZones(state, concealed);
    state.corp.servers.find(({ id }) => id === "rd")!.ice.push(concealed);
    state.cardInstances[concealed]!.zone = {
      side: "corp",
      zone: "serverIce",
      serverId: "rd",
    };
  }
  const other = putCorpIceOnServer(
    state,
    "archives",
    zeroCostTarget ? 19 : 1026,
  );
  for (const id of [rd, ...(copies === 2 ? [archives] : []), other]) {
    const card = state.cardInstances[id]!;
    card.rezzed = true;
    card.faceup = true;
    if (card.definitionId === 1025) card.counters = { acid: 2 };
  }
  const source = moveRunnerCardCopyToGrip(state, 1070);
  state = toRunnerTurnFromCorpMain(state);
  state.corp.credits = 15;
  if (hq) {
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    );
    state = finishRun(state);
  }
  state.runner.credits = credits;
  return { state, source, rd, archives, concealed, other, agenda };
}

export function scrapEaterAtTurnEnd(copies = 2, empty = false) {
  const f = vibrations({ credits: 30, copies, scrapEater: true });
  const state = apply(
    f.state,
    offers(f.state, f.source).find((a) => a.payload?.targetCardId === f.rd)!,
  );
  const candidates = empty
    ? []
    : [1317, 1318, 457, 449].map((id) =>
        moveCorpCardToArchives(state, id, false),
      );
  keepOnlyCorpArchivesCards(state, candidates);
  state.corp.credits = 0;
  const end = apply(
    state,
    offer(state, "runner", (a) => a.type === "end_turn"),
  );
  return { ...f, state, candidates, end };
}

export function offers(state: GameState, source: string) {
  return getLegalActions(state, "runner").filter(
    (a) => a.type === "play_event" && a.source === source,
  );
}
