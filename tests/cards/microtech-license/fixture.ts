import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  apply,
  moveRunnerCardCopyToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src";

export const MICROTECH = 1284;
export function microtechFixture(seed = "microtech-license", install = true) {
  let before = createGameAfterSetup({
    seed,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: MICROTECH, quantity: 1 },
      ],
    },
    corpDeck: DEMO_DECKS.demo_corp_001,
  });
  before = apply(before, "corp", (a) => a.type === "mandatory_draw");
  before = toRunnerTurnFromCorpMain(before);
  const source = moveRunnerCardCopyToGrip(before, MICROTECH);
  before.runner.credits = 12;
  before.runner.clicks = 4;
  const state = install
    ? apply(
        before,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      )
    : before;
  return { before, state, source };
}

export function microtechOffer(s: GameState, id: string) {
  return getLegalActions(s, "runner").find(
    (a) =>
      a.source === id &&
      a.type === "trigger_ability" &&
      a.payload?.runnerAbility === "license_trash_rd_top",
  );
}

export function finishRun(s: GameState, fort: "rd" | "hq", successful = true) {
  let n = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === fort,
  );
  for (let i = 0; i < 14 && n.run; i++) {
    n = apply(n, n.activeSide, (a) =>
      successful
        ? [
            "continue_run",
            "access_card",
            "decline_rez",
            "decline_trash",
            "decline_steal",
            "steal_agenda",
          ].includes(a.type)
        : a.type === "jack_out" || a.type === "continue_run",
    );
  }
  if (n.run) throw Error("Expected real run to finish");
  return n;
}

export function limitRd(s: GameState, count: number) {
  for (const id of s.corp.rd.slice(count)) {
    removeFromAllZones(s, id);
    s.corp.archives.push(id);
    Object.assign(s.cardInstances[id]!, {
      faceup: false,
      rezzed: false,
      zone: { side: "corp", zone: "archives" },
    });
  }
}
