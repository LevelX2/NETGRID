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

export const WORLDSAT = 1285;
export const WORLD_WALL = 490;
export const WORLD_AGENDA = 412;

export function worldSatFixture(
  seed = "worldsat-license",
  installed = true,
  iceDefinition = WORLD_WALL,
) {
  let before = createGameAfterSetup({
    seed,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: WORLDSAT, quantity: 1 },
        { id: 286, quantity: 1 },
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        ...[iceDefinition, WORLD_AGENDA].map((id) => ({ id, quantity: 1 })),
      ],
    },
  });
  before = apply(before, "corp", (a) => a.type === "mandatory_draw");
  before = toRunnerTurnFromCorpMain(before);
  before.runner.credits = 12;
  before.runner.clicks = 4;
  const source = moveRunnerCardCopyToGrip(before, WORLDSAT);
  const target = "r3";
  const agenda = addCorpCardToHqForTest(
    before,
    WORLD_AGENDA,
    "worldsat-visible-agenda",
  );
  const ice = addCorpCardToHqForTest(
    before,
    iceDefinition,
    "worldsat-visible-ice",
  );
  for (const id of [agenda, ice]) removeFromAllZones(before, id);
  before.corp.servers.push({
    id: target,
    label: "Remote 3",
    kind: "remote",
    ice: [ice],
    root: [agenda],
  });
  Object.assign(before.cardInstances[ice]!, {
    faceup: true,
    rezzed: true,
    zone: { side: "corp", zone: "serverIce", serverId: target },
  });
  Object.assign(before.cardInstances[agenda]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "corp", zone: "serverRoot", serverId: target },
  });
  const state = installed
    ? apply(
        before,
        "runner",
        (a) => a.type === "install_card" && a.source === source,
      )
    : before;
  return { before, state, source, target, agenda, ice };
}

export function worldSatEncounter(s: GameState, target: string) {
  let n = apply(
    s,
    "runner",
    (a) => a.type === "start_run" && a.payload?.serverId === target,
  );
  for (let i = 0; i < 7 && n.run?.phase !== "encounter_ice"; i++)
    n = apply(
      n,
      n.activeSide,
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
  if (n.run?.phase !== "encounter_ice")
    throw Error("Expected a real WorldSat encounter");
  return n;
}
export function worldSatBreak(s: GameState, source: string) {
  return getLegalActions(s, "runner").find(
    (a) =>
      a.type === "trigger_ability" &&
      a.source === source &&
      a.payload?.runnerAbility === "license_break_encounter",
  );
}
export function worldSatFinish(s: GameState) {
  let n = s;
  for (let i = 0; i < 16 && n.run; i++)
    n = apply(n, n.activeSide, (a) =>
      [
        "continue_run",
        "access_card",
        "steal_agenda",
        "decline_rez",
        "decline_trash",
      ].includes(a.type),
    );
  if (n.run) throw Error("Expected finished WorldSat run");
  return n;
}
