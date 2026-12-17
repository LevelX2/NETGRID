import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  installRunnerProgramForTest,
  putCorpIceOnServer,
  putCorpRootInRemote,
  scoreRunnerAgendaForTest,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { apply, offer } from "../lobe-yank/fixture";
import { choose } from "../../maintenance-window/repair-reactive-group/fixture";

export { apply, offer, assertReplay } from "../lobe-yank/fixture";
export { choose } from "../../maintenance-window/repair-reactive-group/fixture";

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cm-c019-corp",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 1019, quantity: 1 }],
};

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "cm-c019-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 226, quantity: 1 }],
};

export function deusExMachina(
  params: {
    credits?: number;
    seed?: string;
    breaker?: boolean;
    threatenedRemote?: boolean;
  } = {},
) {
  const {
    credits = 3,
    seed = "cm-c019",
    breaker = false,
    threatenedRemote = false,
  } = params;
  let state = createGameAfterSetup({ seed, corpDeck, runnerDeck });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const serverId = threatenedRemote ? "r1" : "hq";
  if (threatenedRemote) {
    putCorpRootInRemote(state, 588);
    state.agendaPointsToWin = 6;
    scoreRunnerAgendaForTest(state, 588);
    scoreRunnerAgendaForTest(state, 588);
  }
  const ice = putCorpIceOnServer(state, serverId, 1019);
  state = toRunnerTurnFromCorpMain(state);
  state.corp.credits = credits;
  state.runner.credits = 20;
  const decoder = breaker ? installRunnerProgramForTest(state, 226) : undefined;
  return { state, ice, decoder, serverId };
}

export function approach(initial: GameState, ice: string, serverId = "hq") {
  let state = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === serverId,
    ),
  );
  for (let i = 0; i < 10; i++) {
    if (
      state.activeSide === "corp" &&
      state.timingPoint === "run.approach_ice" &&
      getLegalActions(state, "corp").some(
        (a) =>
          (a.type === "rez_ice" && a.source === ice) ||
          a.type === "decline_rez",
      )
    )
      return state;
    const pass = getLegalActions(state, state.activeSide).find(
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
    if (!pass || !state.run) break;
    state = apply(state, pass);
  }
  throw Error("deus_approach_window_unavailable");
}

export function settleEncounter(state: GameState) {
  for (let i = 0; i < 12 && state.run; i++) {
    if (state.pendingChoice?.source === "printed_subroutine.corp_paid_run") {
      state = choose(state, "decline");
    } else {
      const action = getLegalActions(state, state.activeSide).find((a) =>
        [
          "jack_out",
          "continue_run",
          "decline_rez",
          "decline_trash",
          "access_card",
        ].includes(a.type),
      );
      if (!action) throw Error("deus_encounter_expected_continuation");
      state = apply(state, action);
    }
  }
  if (state.run) throw Error("deus_encounter_did_not_finish");
  return state;
}

export function nextEncounter(initial: GameState, ice: string) {
  let state = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "hq",
    ),
  );
  for (let i = 0; i < 12 && state.run; i++) {
    if (state.run.encounteredIceId === ice) return state;
    const move = getLegalActions(state, state.activeSide).find(
      (a) => a.type === "continue_run" || a.type === "decline_rez",
    );
    if (!move) throw Error("deus_next_encounter_transition_missing");
    state = apply(state, move);
  }
  return state;
}
