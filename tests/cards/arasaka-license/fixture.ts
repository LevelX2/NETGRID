import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import { DEMO_DECKS } from "../../../packages/shared/src";
import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src";
import {
  apply,
  installRunnerProgramCopyForTest,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toCorpTurnFromRunnerMain,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";

export const ARASAKA = 1281;
export const ARASAKA_WALL = 490;
export const ARASAKA_BREAKERS = [1178, 1180, 286] as const;

export function arasakaFixture(
  seed = "arasaka-printed-alternatives",
  withBreakers: boolean | number = false,
) {
  let initial = createGameAfterSetup({
    seed,
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: ARASAKA, quantity: 2 },
        ...[...ARASAKA_BREAKERS, 222].map((id) => ({ id, quantity: 1 })),
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards,
        { id: ARASAKA_WALL, quantity: 1 },
      ],
    },
  });
  initial = apply(initial, "corp", (a) => a.type === "mandatory_draw");
  initial = toRunnerTurnFromCorpMain(initial);
  initial.runner.credits = 12;
  initial.runner.clicks = 4;
  const source = moveRunnerCardCopyToGrip(initial, ARASAKA);
  const sourceCopy = Object.values(initial.cardInstances).find(
    (c) => c.definitionId === ARASAKA && c.instanceId !== source,
  )!.instanceId;
  const wall = putCorpIceOnServer(initial, "rd", ARASAKA_WALL);
  Object.assign(initial.cardInstances[wall]!, {
    faceup: true,
    rezzed: true,
    strengthModifier: 2,
  });
  const models = withBreakers
    ? [...ARASAKA_BREAKERS, 222]
        .slice(0, typeof withBreakers === "number" ? withBreakers : undefined)
        .map((id) => installRunnerProgramCopyForTest(initial, id))
    : [];
  const state = apply(
    initial,
    "runner",
    (a) => a.type === "install_card" && a.source === source,
  );
  return { initial, state, source, sourceCopy, wall, models };
}
export function arasakaRun(
  state: ReturnType<typeof arasakaFixture>["state"],
  source: string,
  selection?: "code_gate" | "wall",
  fort = "rd",
) {
  return getLegalActions(state, "runner").find(
    (a) =>
      a.type === "activated_card_ability" &&
      a.source === source &&
      a.payload?.serverId === fort &&
      a.payload?.selectedSubtype === selection,
  );
}
export function corpTrashArasakaFixture(
  seed = "arasaka-licensed-corp-trash",
  withBreakers: boolean | number = true,
) {
  const f = arasakaFixture(seed, withBreakers);
  f.state.runner.tags = 2;
  let corp = toCorpTurnFromRunnerMain(f.state);
  if (getLegalActions(corp, "corp").some((a) => a.type === "mandatory_draw"))
    corp = apply(corp, "corp", (a) => a.type === "mandatory_draw");
  corp.corp.credits = 6;
  return { ...f, corp };
}

export function arasakaWinningRunFixture(
  mode: "delta" | "base",
  fromGrip = false,
) {
  const f = arasakaFixture(`arasaka-winning-${mode}`, true);
  const state = fromGrip ? f.initial : f.state;
  state.agendaPointsToWin = 2;
  state.runner.credits = fromGrip ? 7 : 2;
  state.runner.clicks = (mode === "delta" ? 1 : 2) + (fromGrip ? 1 : 0);
  const target = "r3";
  state.corp.servers.push({
    id: target,
    kind: "remote",
    label: "Remote 3",
    ice: [],
    root: [],
  });
  const agenda = addCorpCardToHqForTest(state, 588, "arasaka-open-agenda");
  removeFromAllZones(state, agenda);
  state.corp.servers.find(({ id }) => id === target)!.root.push(agenda);
  Object.assign(state.cardInstances[agenda]!, {
    faceup: true,
    rezzed: false,
    zone: { side: "corp", zone: "serverRoot", serverId: target },
  });
  const strong = mode === "delta" ? 491 : ARASAKA_WALL;
  const count = fromGrip && mode === "delta" ? 3 : 1;
  for (let i = 0; i < count; i++) {
    const wall = addCorpCardToHqForTest(
      state,
      strong,
      `arasaka-winning-wall-${i}`,
    );
    removeFromAllZones(state, wall);
    state.corp.servers.find(({ id }) => id === target)!.ice.push(wall);
    Object.assign(state.cardInstances[wall]!, {
      faceup: true,
      rezzed: true,
      strengthModifier: mode === "delta" ? 1 : 2,
      zone: { side: "corp", zone: "serverIce", serverId: target },
    });
  }
  return { ...f, state, agenda, target };
}
