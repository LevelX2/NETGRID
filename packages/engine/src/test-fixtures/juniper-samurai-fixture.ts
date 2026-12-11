import {
  createGameAfterSetup,
  getPlayerView,
  CARD_DEFINITIONS_BY_ID,
} from "../index";
import { DEMO_DECKS, type GameState } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  applyChoices,
  encounterIce,
} from "./mechanic-smoke-fixtures";
import {
  addCorpCardToHqForTest,
  addInstalledRunnerProgramForTest,
  addRezzedCorpRootForTest,
  addRezzedCorpIceForTest,
} from "./index-test-helpers";
export { apply, applyChoice, encounterIce };

export function addRigCard(
  state: GameState,
  definitionId: number,
  suffix: string,
) {
  const id = addInstalledRunnerProgramForTest(state, definitionId, suffix);
  const type = CARD_DEFINITIONS_BY_ID[definitionId]!.type;
  if (type !== "program") {
    state.runner.rig.programs = state.runner.rig.programs.filter(
      (c) => c !== id,
    );
    if (type === "hardware") state.runner.rig.hardware.push(id);
    else if (type === "resource") state.runner.rig.resources.push(id);
    else throw Error("rig_fixture_type_invalid");
  }
  return id;
}

/** Controlled initial board; all installation, entry and later decisions are native. */
export function juniperSetup(
  count = 6,
  options: {
    temporary?: boolean;
    clown?: boolean;
    vortex?: boolean;
    regulator?: boolean;
  } = {},
) {
  let state = createGameAfterSetup({
    seed: "juniper-samurai-native",
    corpDeck: DEMO_DECKS.demo_corp_001,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  state.corp.credits = 30;
  state.runner.credits = 30;
  const ice = addCorpCardToHqForTest(state, 1026, "juniper");
  if (options.vortex) addRezzedCorpIceForTest(state, 19, "rd", "vortex");
  if (options.temporary) addRezzedCorpRootForTest(state, 570, "r1", "dreff");
  const regulator = options.regulator
    ? addRezzedCorpRootForTest(
        state,
        624,
        options.temporary ? "r1" : "rd",
        "regulator",
      )
    : undefined;
  const rig = Array.from({ length: count }, (_, i) =>
    addRigCard(
      state,
      i === 0 ? 266 : options.clown && i === 1 ? 224 : 193,
      "rig" + i,
    ),
  );
  return { state, ice, rig, regulator, options };
}
export function enterJuniper(setup: ReturnType<typeof juniperSetup>) {
  let { state } = setup;
  if (!setup.options.temporary)
    state = apply(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === setup.ice &&
        a.payload?.serverId === "rd",
    );
  state = apply(state, "corp", (a) => a.type === "end_turn");
  if (state.pendingChoice?.source === "discard_phase") {
    const choice = state.pendingChoice;
    state = applyChoices(
      state,
      "corp",
      choice.options
        .filter((o) => o.value !== setup.ice)
        .slice(0, choice.minSelections)
        .map((o) => o.id),
    );
  }
  if (state.pendingChoice)
    throw Error(
      JSON.stringify({
        timing: state.timingPoint,
        choice: state.pendingChoice,
      }),
    );
  const before = structuredClone(state);
  if (setup.options.temporary) {
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "r1",
    );
    state = applyChoice(
      state,
      "corp",
      state.pendingChoice!.options.find((o) => o.value === setup.ice)!.id,
    );
  } else state = encounterIce(state, "rd", 1026);
  return { ...setup, before, state };
}
export function currentJuniper(state: GameState) {
  return getPlayerView(state, "runner").run!.encounteredIce!;
}
