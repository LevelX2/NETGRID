import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  installRunnerProgramForTest,
  moveRunnerCardCopyToGrip,
  putCorpIceCopyOnServer,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  choose,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  choose,
  offer,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

export const spite = 1074;
export const neuralBlade = 470;
export const sourceAgenda = 432;
export const destinationAgenda = 424;
const remoteUpgrade = 578;
export const spiteRunnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "spite-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: spite, quantity: 1 },
    { id: 282, quantity: 1 },
  ],
};
export const spiteCorpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "spite-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[
      neuralBlade,
      sourceAgenda,
      destinationAgenda,
      535,
      remoteUpgrade,
      491,
      1021,
    ].map((id) => ({
      id,
      quantity: 3,
    })),
  ],
};
export function spiteFixture({
  credits = 4,
  advancement = 2,
  alternate = false,
  ice = false,
  bugOnly = false,
  puzzle = false,
  seed = "spite-or-malice",
}: {
  credits?: number;
  advancement?: number;
  alternate?: boolean;
  ice?: boolean;
  bugOnly?: boolean;
  puzzle?: boolean;
  seed?: string;
} = {}) {
  let state = createGameAfterSetup({
    seed,
    matchId: seed,
    corpDeck: spiteCorpDeck,
    runnerDeck: spiteRunnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const root = putCorpRootInRemote(state, sourceAgenda);
  state.cardInstances[root]!.advancementCounters = advancement;
  // Do not install multiple agendas on one remote; the Corp may choose
  // a legal different installation in a different fort as printed.
  let dest: string | undefined, fork: string | undefined;
  if (alternate) {
    dest = putCorpRootInRemote(state, destinationAgenda);
    fork = putCorpRootInRemote(state, 535);
    const fort = state.corp.servers.find((s) => s.id === "r1")!;
    fort.root = fort.root.filter((id) => id !== dest && id !== fork);
    state.corp.servers.push({
      id: "r2",
      kind: "remote",
      label: "Remote 2",
      ice: [],
      root: [dest],
    });
    state.corp.servers.push({
      id: "r3",
      kind: "remote",
      label: "Remote 3",
      ice: [],
      root: [fork],
    });
    state.cardInstances[dest]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "r2",
    };
    state.cardInstances[fork]!.zone = {
      side: "corp",
      zone: "serverRoot",
      serverId: "r3",
    };
    state.cardInstances[dest]!.advancementCounters = 3;
  }
  const iceTarget =
    ice || puzzle
      ? putCorpIceCopyOnServer(state, "r1", puzzle ? 1021 : neuralBlade)
      : undefined;
  if (iceTarget)
    Object.assign(state.cardInstances[iceTarget]!, {
      faceup: true,
      rezzed: true,
      counters: puzzle
        ? { puzzle: 2 }
        : bugOnly
          ? { bug: 2 }
          : { power: 3, quality: 2, bug: 1 },
    });
  const a = moveRunnerCardCopyToGrip(state, spite);
  if (puzzle) installRunnerProgramForTest(state, 282);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = credits;
  return { state, source: a, root, iceTarget, dest, fork };
}

export function spitePlay(f: ReturnType<typeof spiteFixture>, server = "r1") {
  return apply(
    f.state,
    offer(
      f.state,
      "runner",
      (a) =>
        a.type === "play_event" &&
        a.source === f.source &&
        a.payload?.serverId === server,
    ),
  );
}

export function spiteReach(state: GameState) {
  let now = state;
  for (let i = 0; i < 36 && now.run && !now.pendingChoice; i++) {
    const choices = getLegalActions(now, now.activeSide);
    const step =
      choices.find((a) => a.type === "break_subroutine") ??
      choices.find(
        (a) =>
          a.payload?.strengthCounterTransfer === true &&
          a.payload?.decision === "forgo",
      ) ??
      choices.find(
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
    if (!step)
      throw Error(
        `Spite or Malice? run continuation missing: ${now.activeSide} ${now.timingPoint} ${JSON.stringify(choices)}`,
      );
    now = apply(now, step);
  }
  return now;
}

export function chooseSpiteSource(
  state: GameState,
  kind: "remove_ice" | "move_advancement",
  amount?: number,
) {
  const option = state.pendingChoice?.options.find(
    (o) =>
      o.metadata?.optionKind === kind &&
      (amount === undefined || o.metadata.amount === amount),
  );
  if (!option) throw Error("Spite or Malice? expected source option absent");
  return choose(state, option.id);
}
