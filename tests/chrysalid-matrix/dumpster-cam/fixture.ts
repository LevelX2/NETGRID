import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  moveRunnerCardToGrip,
  toRunnerTurn,
  toCorpTurnFromRunnerMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  exactCorpHand,
  topCorpDraws,
} from "../../../packages/engine/src/test-fixtures/corp-draw-discard-fixture";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  offer,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

export const CAM_ID = 1048;
export const CAM_TEST_INACTIVE_HQ_EVENTS = [292, 321, 325, 367] as const;
export const camRunnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "dumpster-cam-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: CAM_ID, quantity: 2 },
    ...CAM_TEST_INACTIVE_HQ_EVENTS.map((id) => ({ id, quantity: 1 })),
  ],
};
export const camCorpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[635, 622, 628, 663, 684, 446].map((id) => ({ id, quantity: 2 })),
  ],
};

export function camFixture(handSize = 5) {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "chrysalid-matrix-dumpster-cam",
      corpDeck: camCorpDeck,
      runnerDeck: camRunnerDeck,
    }),
  );
  // Prepare a neutral Corp hand with no scoring opportunity. All plays,
  // successful-run transitions, ordinary discards and purge are real offers.
  const hand = exactCorpHand(
    state,
    [635, 622, 628, 663, 684].slice(0, handSize),
  );
  topCorpDraws(state, [684]);
  for (const id of [...state.corp.archives]) {
    state.corp.rd.push(id);
    Object.assign(state.cardInstances[id]!, {
      zone: { side: "corp", zone: "rd" },
      faceup: false,
      rezzed: false,
    });
  }
  state.corp.archives = [];
  const camera = moveRunnerCardToGrip(state, CAM_ID);
  return { state, camera, hand };
}

export function installCamera(state: GameState, camera: string) {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === camera,
    ),
  );
}

export function startCameraRun(state: GameState, server = "archives") {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === server,
    ),
  );
}

export function finishCameraRun(started: GameState) {
  let state = started;
  for (let i = 0; i < 32 && state.run; i++) {
    const offers = getLegalActions(state, state.activeSide);
    const next = [
      "decline_rez",
      "continue_run",
      "access_card",
      "decline_trash",
      "steal_agenda",
    ]
      .map((type) => offers.find((a) => a.type === type))
      .find(Boolean);
    if (!next) throw Error(`camera_run_unresolved:${state.timingPoint}`);
    state = apply(state, next);
  }
  if (state.run) throw Error("camera_run_did_not_finish");
  return state;
}

export function corpBeforeDiscard(state: GameState) {
  const corp = toCorpTurnFromRunnerMain(state);
  return apply(
    corp,
    offer(corp, "corp", (a) => a.type === "end_turn"),
  );
}

export function corpDiscard(state: GameState, id?: string) {
  const choice = state.pendingChoice;
  if (choice?.source !== "discard_phase" || choice.side !== "corp")
    throw Error("camera_corp_discard_missing");
  const action = offer(state, "corp", (a) => a.type === "resolve_choice");
  const option =
    id === undefined
      ? choice.options[0]
      : choice.options.find((item) => item.value === id);
  if (!option) throw Error("camera_corp_discard_option_missing");
  return apply(state, action, {
    choiceId: choice.choiceId,
    selectedOptionIds: [option.id],
  });
}
