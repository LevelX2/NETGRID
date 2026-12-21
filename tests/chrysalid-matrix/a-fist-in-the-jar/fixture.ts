import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type ServerId,
} from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { removeFromAllZones } from "../../../packages/engine/src/game/state/zone-mutation";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  offer,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

const replaySeed = "fist-in-jar-live";
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: replaySeed,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 1011, quantity: 2 },
    { id: 98, quantity: 2 },
  ],
};
export const runnerDeck = DEMO_DECKS.demo_runner_001;
export type Fort = Exclude<ServerId, "new_remote">;

export function main(configuredRunnerDeck = runnerDeck) {
  let state = createGameAfterSetup({
    seed: replaySeed,
    corpDeck,
    runnerDeck: configuredRunnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 20;
  state.runner.credits = 20;
  const source = moveCorpCardToHq(state, 1011);
  return { state, source };
}

export function fixture(
  options: {
    zone?: "installed" | "hq" | "rd" | "archives";
    rezzed?: boolean;
    ice?: "unrezzed" | "rezzed";
    runnerDeck?: typeof runnerDeck;
  } = {},
) {
  const { zone = "installed", rezzed = false, ice } = options;
  const f = main(options.runnerDeck);
  let state = f.state;
  if (zone === "installed") {
    state = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === f.source &&
          a.payload?.serverId === "new_remote",
      ),
    );
    if (rezzed)
      state = apply(
        state,
        offer(
          state,
          "corp",
          (a) => a.type === "rez_card" && a.source === f.source,
        ),
      );
    if (ice) {
      const wall = putCorpIceOnServer(state, "r1", 98);
      if (ice === "rezzed")
        state = apply(
          state,
          offer(
            state,
            "corp",
            (a) => a.type === "rez_card" && a.source === wall,
          ),
        );
    }
  } else {
    removeFromAllZones(state, f.source);
    if (zone === "hq") {
      for (const id of [...state.corp.hq]) {
        removeFromAllZones(state, id);
        state.corp.rd.push(id);
        state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
      }
    }
    state.corp[zone].unshift(f.source);
    Object.assign(state.cardInstances[f.source]!, {
      zone: { side: "corp", zone },
      rezzed: false,
      faceup: zone === "archives",
    });
  }
  return {
    state: toRunnerTurnFromCorpMain(state),
    source: f.source,
    serverId: (zone === "installed" ? "r1" : zone) as Fort,
  };
}

export function start(state: GameState, serverId: Fort = "r1") {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === serverId,
    ),
  );
}

export function accessSource(f: ReturnType<typeof fixture>) {
  let state = start(f.state, f.serverId);
  for (let i = 0; i < 50; i++) {
    if (state.run?.accessedCardId === f.source) return state;
    state = advanceRun(state);
  }
  throw Error("Access did not reach the bound source");
}

export function advanceRun(state: GameState) {
  return apply(
    state,
    offer(state, state.activeSide, (a) =>
      [
        "access_card",
        "decline_rez",
        "continue_run",
        "advance_run",
        "decline_trash",
        "steal_agenda",
      ].includes(a.type),
    ),
  );
}

export function finishRun(state: GameState, trashSource?: string) {
  for (let i = 0; i < 50 && state.run; i++) {
    const trash =
      state.run.accessedCardId === trashSource && trashSource
        ? getLegalActions(state, "runner").find(
            (a) => a.type === "trash_accessed_card",
          )
        : undefined;
    state = trash ? apply(state, trash) : advanceRun(state);
  }
  if (state.run) throw Error("Run did not finish");
  return state;
}

export function lockedEmptyFort() {
  const initial = fixture();
  const accessed = accessSource(initial);
  return {
    ...initial,
    initial: initial.state,
    accessed,
    state: finishRun(accessed, initial.source),
  };
}
