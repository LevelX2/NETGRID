import {
  createGameAfterSetup,
  getPlayerView,
} from "../../../packages/engine/src/index";
import {
  encounterIce,
  moveRunnerCardCopyToGrip,
  putCorpIceOnServer,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  addRezzedCorpRootForTest,
  addCorpCardToHqForTest,
} from "../../../packages/engine/src/test-fixtures/index-test-helpers";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import { apply, choose, offer, assertReplay } from "../mule/fixture";
export { apply, choose, offer, assertReplay };

export const DIAGNOSIS = 713;
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "diagnosis-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: DIAGNOSIS, quantity: 2 },
    { id: 711, quantity: 1 },
    { id: 213, quantity: 1 },
    { id: 660, quantity: 1 },
  ],
};
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "diagnosis-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 17, quantity: 1 },
    { id: 691, quantity: 1 },
    { id: 703, quantity: 1 },
  ],
};

export function fixture(
  options: {
    ice?: number;
    strain?: number;
    copies?: number;
    temporary?: boolean;
    hosted?: boolean;
    breaker?: number;
  } = {},
) {
  const definitionId = options.ice ?? 17;
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "diagnosis-native",
      corpDeck,
      runnerDeck,
    }),
  );
  state.runner.credits = 30;
  state.corp.credits = 30;
  let host: string | undefined;
  if (options.hosted) {
    host = moveRunnerCardCopyToGrip(state, 213);
    state = apply(
      state,
      offer(state, "runner", "install_card", (a) => a.source === host),
    );
  }
  const sources: string[] = [];
  for (let i = 0; i < (options.copies ?? 1); i++) {
    const source = moveRunnerCardCopyToGrip(state, DIAGNOSIS);
    state = apply(
      state,
      offer(
        state,
        "runner",
        "install_card",
        (a) => a.source === source && a.payload?.hostOnCardId === host,
      ),
    );
    sources.push(source);
  }
  const breaker = moveRunnerCardCopyToGrip(state, options.breaker ?? 711);
  state = apply(
    state,
    offer(
      state,
      "runner",
      "install_card",
      (a) => a.source === breaker && a.payload?.hostOnCardId === host,
    ),
  );
  let ice = putCorpIceOnServer(state, "rd", definitionId);
  if (options.temporary) {
    addRezzedCorpRootForTest(state, 570, "r1", "diagnosis-dreff");
    ice = addCorpCardToHqForTest(
      state,
      definitionId,
      "diagnosis-temporary-ice",
    );
  }
  if (options.strain)
    state.cardInstances[ice]!.counters = { strain: options.strain };
  const before = structuredClone(state);
  if (options.temporary) {
    state = apply(
      state,
      offer(state, "runner", "start_run", (a) => a.payload?.serverId === "r1"),
    );
    state = choose(
      state,
      state.pendingChoice!.options.find((o) => o.value === ice)!.id,
    );
  } else state = encounterIce(state, "rd", definitionId);
  return { before, state, ice, breaker, sources, host };
}

export function strength(
  state: GameState,
  cardId: string,
  side: "corp" | "runner" = "runner",
) {
  const view = getPlayerView(state, side);
  return (side === "runner" ? view.own.rig : view.opponent.rig)!.find(
    (c) => c.instanceId === cardId,
  )?.strength;
}

export function strengthChanges(state: GameState) {
  return state.eventLog
    .flatMap((e) => e.publicPayload.resolvedEffects ?? [])
    .filter((e) => e.kind === "icebreaker_strength_change");
}
