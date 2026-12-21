import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  moveRunnerCardToGrip,
  putCorpRootInRemote,
  toCorpTurnFromRunnerMain,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { exactCorpHand } from "../../../packages/engine/src/test-fixtures/corp-draw-discard-fixture";
import { addCorpCardToHqForTest } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { resource } from "../headmaster/fixture";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  offer,
  choose,
  prevent,
  assertReplay,
} from "../../maintenance-window/repair-reactive-group/fixture";

export const JAYNE = 1062;
export const BANK = "bank_resource_sacrifice_remote_run";
export const RUN = "resource_sacrifice_remote_run";
export const HQ_LOOK = "successful_hq_run_inspect_all_hq";
export const jayneDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "jayne-apprentice-cynic-deck",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: JAYNE, quantity: 2 }],
};
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[541, 588, 635, 628]
      .filter((id) => !DEMO_DECKS.demo_corp_001.cards.some((c) => c.id === id))
      .map((id) => ({ id, quantity: 2 })),
  ],
};

export function jayneFixture(
  settings: {
    kind?: "asset" | "agenda" | "no_remote";
    known?: boolean;
    otherResource?: boolean;
  } = {},
) {
  const { kind = "asset", known = false, otherResource = false } = settings;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "jayne-apprentice-cynic",
      runnerDeck: jayneDeck,
      corpDeck,
    }),
  );
  state.runner.credits = 16;
  const jayne = moveRunnerCardToGrip(state, JAYNE);
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === jayne,
    ),
  );
  const remoteCard =
    kind === "no_remote"
      ? undefined
      : putCorpRootInRemote(state, kind === "asset" ? 541 : 588);
  if (remoteCard && known) state.cardInstances[remoteCard]!.faceup = true;
  const sacrificed = otherResource ? resource(state, 373, "jayne-cost") : jayne;
  return {
    state,
    jayne,
    sacrificed,
    remoteCard,
    hq: exactCorpHand(state, [635, 628]),
  };
}

export function throughAccess(state: GameState, stopAtAccess = false) {
  let s = state;
  for (let i = 0; s.run && !s.pendingChoice && i < 25; i++) {
    if (stopAtAccess && s.run.accessedCardId) return s;
    const legal = getLegalActions(s, s.activeSide);
    const next = [
      "decline_rez",
      "continue_run",
      "access_card",
      "decline_trash",
      "steal_agenda",
    ]
      .map((type) => legal.find((a) => a.type === type))
      .find(Boolean);
    if (!next) throw Error(`jayne_run_stalled:${s.timingPoint}`);
    s = apply(s, next);
  }
  return s;
}

export function successfulHq(state: GameState) {
  const run = offer(
    state,
    "runner",
    (a) =>
      a.type === "start_run" &&
      a.source === "basic_action" &&
      a.payload?.serverId === "hq",
  );
  return throughAccess(apply(state, run));
}

export function startMeatDamage(state: GameState) {
  const corp = toCorpTurnFromRunnerMain(state);
  corp.runner.tags = 1;
  corp.corp.credits = 12;
  const scorch = addCorpCardToHqForTest(corp, 514, "jayne-scorched-earth");
  const pending = apply(
    corp,
    offer(
      corp,
      "corp",
      (a) => a.type === "play_operation" && a.source === scorch,
    ),
  );
  return { corp, pending };
}
