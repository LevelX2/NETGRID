import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  installRunnerProgramForTest,
  moveRunnerCardToGrip,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  exactCorpHand,
  topCorpDraws,
} from "../../../packages/engine/src/test-fixtures/corp-draw-discard-fixture";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  offer,
  assertReplay,
  choose,
} from "../../maintenance-window/repair-reactive-group/fixture";

export const MARKUS = 1059;
export const markusRunnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "markus-apprentice-sysop-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: MARKUS, quantity: 2 }],
};
export const markusCorpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "markus-apprentice-sysop-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    ...[635, 628, 446, 541, 15].map((id) => ({ id, quantity: 2 })),
  ],
};

export function markusFixture({
  agenda = false,
  HQ = false,
  install = true,
  asset = false,
  glacier = false,
}: {
  agenda?: boolean;
  HQ?: boolean;
  install?: boolean;
  asset?: boolean;
  glacier?: boolean;
} = {}) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "markus-apprentice-sysop",
      corpDeck: markusCorpDeck,
      runnerDeck: markusRunnerDeck,
    }),
  );
  state.runner.credits = 12;
  const markus = moveRunnerCardToGrip(state, MARKUS);
  const breaker = installRunnerProgramForTest(state, 597);
  const targetDefinitionId = agenda ? 588 : asset ? 541 : glacier ? 15 : 635;
  if (HQ) exactCorpHand(state, [targetDefinitionId]);
  else topCorpDraws(state, [targetDefinitionId]);
  if (install)
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === markus,
      ),
    );
  const targetIce = (HQ ? state.corp.hq : state.corp.rd)[0]!;
  return { state, markus, breaker, targetIce, targetDefinitionId };
}

export function markusRun(
  state: GameState,
  source: string,
  breaker: string,
  serverId: "hq" | "rd" = "rd",
) {
  return apply(
    state,
    offer(
      state,
      "runner",
      (a) =>
        a.type === "start_run" &&
        a.source === source &&
        a.payload?.targetCardId === breaker &&
        a.payload?.serverId === serverId,
    ),
  );
}

export function throughMarkusAccess(started: GameState) {
  let state = started;
  for (let i = 0; state.run && !state.pendingChoice && i < 25; i++) {
    const actions = getLegalActions(state, state.activeSide);
    const next = ["decline_rez", "continue_run", "access_card", "decline_trash"]
      .map((type) => actions.find((a) => a.type === type))
      .find(Boolean);
    if (!next) throw Error(`markus_access_unresolved:${state.timingPoint}`);
    state = apply(state, next);
  }
  return state;
}
