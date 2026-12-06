import {
  createGameAfterSetup,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveCorpCardToHq,
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { enterEncounterFromMovementWindow } from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { apply, offer, choose } from "../modal-ice/fixture";
export { apply, offer, choose };

export const BARN_OWL = 729;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "barn-owl-corp",
  cards: [...DEMO_DECKS.demo_corp_001.cards, { id: BARN_OWL, quantity: 1 }],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "barn-owl-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter(
      (c) => ![266, 373].includes(c.id),
    ),
    { id: 266, quantity: 1 },
    { id: 373, quantity: 1 },
  ],
};

export function fixture(
  options: {
    breaker?: boolean;
    prevention?: boolean;
    profile?: GameState["traceRulesProfile"];
  } = {},
) {
  let state = createGameAfterSetup({
    seed: "barn-owl-native",
    corpDeck,
    runnerDeck,
    traceRulesProfile: options.profile ?? "modern_open",
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  state.corp.credits = 8;
  const source = moveCorpCardToHq(state, BARN_OWL);
  state = apply(
    state,
    offer(
      state,
      "corp",
      "install_card",
      (a) => a.source === source && a.payload?.serverId === "hq",
    ),
  );
  const installed = structuredClone(state);
  state = toRunnerTurnFromCorpMain(state);
  state.runner.credits = 20;
  let breaker: string | undefined;
  let prevention: string | undefined;
  for (const id of [
    ...(options.breaker ? [266] : []),
    ...(options.prevention ? [373] : []),
  ]) {
    const card = moveRunnerCardToGrip(state, id);
    state = apply(
      state,
      offer(state, "runner", "install_card", (a) => a.source === card),
    );
    if (id === 266) breaker = card;
    else prevention = card;
  }
  const before = structuredClone(state);
  state = apply(
    state,
    offer(state, "runner", "start_run", (a) => a.payload?.serverId === "hq"),
  );
  const beforeRez = structuredClone(state);
  state = apply(
    state,
    offer(state, "corp", "rez_ice", (a) => a.source === source),
  );
  state = enterEncounterFromMovementWindow(state);
  return { before, beforeRez, installed, state, source, breaker, prevention };
}

export function breakIndexes(state: GameState, indexes: readonly number[]) {
  if (!indexes.length) return state;
  for (let i = 0; i < 2; i++)
    state = apply(state, offer(state, "runner", "pump_breaker"));
  for (const index of indexes)
    state = apply(
      state,
      offer(
        state,
        "runner",
        "break_subroutine",
        (a) => a.payload?.subroutineIndex === index,
      ),
    );
  return state;
}

export function continueEncounter(state: GameState) {
  return apply(state, offer(state, "runner", "continue_run"));
}

export function resolveTrace(state: GameState, corpBid = 0, runnerBid = 0) {
  return choose(choose(state, `bid_${corpBid}`), `bid_${runnerBid}`);
}

export function assertReplay(before: GameState, after: GameState) {
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!result.ok || hashState(result.state) !== hashState(after))
    throw Error("barn_owl_replay_mismatch");
}
