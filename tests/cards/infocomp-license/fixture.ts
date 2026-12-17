import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import {
  apply,
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src";

export const INFOCOMP = 1283;
export const RESEARCH = 412;
export const BLACK_OPS = 405;
export const GRAY_OPS = 406;
export type AgendaSubtype = "research" | "black_ops" | "gray_ops";

export function infocompFixture(
  seed = "infocomp",
  topic?: AgendaSubtype,
  winningSubtype: AgendaSubtype = "research",
) {
  let ready = createGameAfterSetup({
    seed,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: INFOCOMP, quantity: 1 },
        { id: 1282, quantity: 1 },
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: RESEARCH, quantity: 1 },
        { id: BLACK_OPS, quantity: 1 },
        { id: GRAY_OPS, quantity: 1 },
      ],
    },
  });
  ready = apply(ready, "corp", (a) => a.type === "mandatory_draw");
  ready = toRunnerTurnFromCorpMain(ready);
  const source = moveRunnerCardCopyToGrip(ready, INFOCOMP);
  const otherLicense = moveRunnerCardCopyToGrip(ready, 1282);
  ready.runner.credits = 14;
  ready.runner.clicks = 4;
  const target = "r3";
  const ids = { research: RESEARCH, black_ops: BLACK_OPS, gray_ops: GRAY_OPS };
  const agenda = addCorpCardToHqForTest(
    ready,
    ids[winningSubtype],
    "infocomp-visible-agenda",
  );
  removeFromAllZones(ready, agenda);
  ready.corp.servers.push({
    id: target,
    kind: "remote",
    label: "Remote 3",
    ice: [],
    root: [agenda],
  });
  Object.assign(ready.cardInstances[agenda]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "corp", zone: "serverRoot", serverId: target },
  });
  const state = topic
    ? apply(
        ready,
        "runner",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.selectedSubtype === topic,
      )
    : ready;
  return { ready, state, source, otherLicense, agenda, target };
}

export function infocompRetarget(
  state: GameState,
  id: string,
  subtype: AgendaSubtype,
) {
  return getLegalActions(state, "runner").find(
    (a) =>
      a.type === "trigger_ability" &&
      a.source === id &&
      a.payload?.runnerAbility === "change_license_agenda_subtype" &&
      a.payload?.selectedSubtype === subtype,
  );
}

export function accessInfocompAgenda(state: GameState, target: string) {
  let s = apply(
    state,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === target,
  );
  for (let i = 0; i < 8 && s.run && !s.run.accessedCardId; i++)
    s = apply(
      s,
      s.activeSide,
      (a) => a.type === "continue_run" || a.type === "access_card",
    );
  return s;
}
