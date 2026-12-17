import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  installRunnerHardwareForTest,
  installRunnerProgramForTest,
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  scoreCorpAgendaForTest,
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

const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "surge-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[1119, 446, 1127, 505, 724].map((id) => ({ id, quantity: 1 })),
  ],
};
export const surgeRunnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "surge-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    ...[1049, 273, 730].map((id) => ({ id, quantity: id === 1049 ? 2 : 1 })),
  ],
};

export function surgeState(
  options: {
    ice?: number;
    shield?: boolean;
    installed?: boolean;
    corp?: boolean;
    grip?: number;
    sidecar?: boolean;
  } = {},
) {
  let state = createGameAfterSetup({
    seed: "surge-r012",
    corpDeck,
    runnerDeck: options.sidecar
      ? {
          ...surgeRunnerDeck,
          cards: [
            ...surgeRunnerDeck.cards,
            ...[1054, 382].map((id) => ({ id, quantity: 1 })),
          ],
        }
      : surgeRunnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 30;
  state.runner.credits = 10;
  const ice = putCorpIceOnServer(state, "hq", options.ice ?? 1119);
  // Only test starting setup is authored. The encounter, damage, and all turn
  // transitions use authoritative offered actions.
  Object.assign(state.cardInstances[ice]!, { rezzed: true, faceup: true });
  const suppressor =
    options.installed || options.corp
      ? installRunnerHardwareForTest(state, 1049)
      : moveRunnerCardToGrip(state, 1049);
  if (options.shield) installRunnerProgramForTest(state, 273);
  if (options.corp) {
    scoreCorpAgendaForTest(state, 724);
    state.runner.tags = 1;
    return { state, suppressor, operation: moveCorpCardToHq(state, 505) };
  }
  state = toRunnerTurnFromCorpMain(state);
  if (options.grip !== undefined) {
    for (const id of state.runner.grip.splice(options.grip)) {
      state.runner.stack.push(id);
      state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    }
  }
  return { state, suppressor };
}

export function throughDamagingEncounter(
  initial: GameState,
  prevention: (state: GameState) => string = () => "pass",
) {
  let state = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  for (let i = 0; i < 32 && state.run && !state.winner; i++) {
    if (state.pendingChoice?.source.startsWith("v120.event_modification")) {
      state = choose(state, prevention(state));
      continue;
    }
    const actions = getLegalActions(state, state.activeSide);
    const action =
      (state.run.phase === "movement"
        ? actions.find((a) => a.type === "jack_out")
        : undefined) ??
      actions.find((a) =>
        [
          "continue_run",
          "decline_rez",
          "decline_trash",
          "access_card",
        ].includes(a.type),
      );
    if (!action)
      throw Error(`surge_encounter_continuation_missing:${state.timingPoint}`);
    state = apply(state, action);
  }
  if (state.run) throw Error("surge_encounter_did_not_finish");
  return state;
}
