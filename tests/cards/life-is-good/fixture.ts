import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { DEMO_DECKS } from "../../../packages/shared/src";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src";
import {
  apply,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { addRunnerHandCard } from "../electronic-interference/fixture";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";

export const LIFE_IS_GOOD = 1280;
export const JUNKYARD_BBS = 377;

export function lifeIsGoodFixture(seed = "life-is-good-stack-heap") {
  let s = createGameAfterSetup({
    seed,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: LIFE_IS_GOOD, quantity: 1 },
        { id: JUNKYARD_BBS, quantity: 1 },
      ],
    },
  });
  s = apply(s, "corp", (a) => a.type === "mandatory_draw");
  s = toRunnerTurnFromCorpMain(s);
  s.runner.credits = 6;
  s.runner.clicks = 4;
  const source = moveRunnerCardCopyToGrip(s, LIFE_IS_GOOD);
  const junkyard = moveRunnerCardCopyToGrip(s, JUNKYARD_BBS);
  for (const [index, id] of [222, 223, 286, 1178].entries()) {
    const key = `life-heap-${index}`;
    addRunnerHandCard(s, key, id);
    removeFromAllZones(s, key);
    s.runner.heap.push(key);
    Object.assign(s.cardInstances[key]!, {
      zone: { side: "runner", zone: "heap" },
      faceup: true,
      rezzed: true,
    });
  }
  return {
    source,
    junkyard,
    before: s,
    state: apply(
      s,
      "runner",
      (a) => a.type === "install_card" && a.source === source,
    ),
  };
}
export function lifeIsGoodAction(
  state: ReturnType<typeof lifeIsGoodFixture>["state"],
  source: string,
  pile: "stack" | "heap",
) {
  return getLegalActions(state, "runner").find(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.runnerPileShuffleTarget === pile,
  );
}

export function lifeIsGoodRecoveryRace(seed = "life-is-good-majority-race") {
  const f = lifeIsGoodFixture(seed);
  const s = apply(
    f.state,
    "runner",
    (a) => a.type === "install_card" && a.source === f.junkyard,
  );
  s.runner.credits = 4;
  s.runner.clicks = 3;
  s.agendaPointsToWin = 2;
  for (const [index, id] of s.runner.heap.entries())
    s.cardInstances[id]!.definitionId = index < 3 ? 1178 : 222;
  for (const id of s.runner.grip.slice()) {
    removeFromAllZones(s, id);
    s.runner.stack.push(id);
    Object.assign(s.cardInstances[id]!, {
      zone: { side: "runner", zone: "stack" },
      faceup: false,
      rezzed: false,
    });
  }
  addRunnerHandCard(s, "life-race-grip-a", 222);
  addRunnerHandCard(s, "life-race-grip-b", 223);
  const fort = "r3";
  s.corp.servers.push({
    id: fort,
    kind: "remote",
    label: "Remote 3",
    ice: [],
    root: [],
  });
  const agenda = addCorpCardToHqForTest(s, 588, "life-race-visible-agenda");
  removeFromAllZones(s, agenda);
  s.corp.servers.find(({ id }) => id === fort)!.root.push(agenda);
  Object.assign(s.cardInstances[agenda]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "corp", zone: "serverRoot", serverId: fort },
  });
  addCorpCardToHqForTest(s, 456, "life-race-code-gate");
  for (const central of ["hq", "rd"] as const) {
    const centralWall = addCorpCardToHqForTest(
      s,
      491,
      `life-race-wall-${central}`,
    );
    removeFromAllZones(s, centralWall);
    s.corp.servers.find(({ id }) => id === central)!.ice.push(centralWall);
    Object.assign(s.cardInstances[centralWall]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverIce", serverId: central },
    });
  }
  const ice = putCorpIceOnServer(s, fort, 456);
  Object.assign(s.cardInstances[ice]!, {
    faceup: true,
    rezzed: true,
    strengthModifier: 1,
  });
  return { ...f, state: s, agenda, fort };
}
