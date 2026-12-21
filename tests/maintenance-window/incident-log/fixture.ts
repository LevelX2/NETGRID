import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type TraceRulesProfile,
} from "../../../packages/shared/src/index";
import {
  putCorpIceOnServer,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  apply,
  offer,
  choose,
  assertReplay,
} from "../repair-reactive-group/fixture";
import { endTurn, run } from "../lena-pays-on-time/fixture";
export { apply, offer, choose, assertReplay, endTurn, run };

export const CARD = 728;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "incident-log-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: CARD, quantity: 3 },
    { id: 449, quantity: 1 },
    { id: 727, quantity: 1 },
  ],
};
export function fixture(
  profile: TraceRulesProfile = "modern_open",
  withProtection = false,
) {
  let state = createGameAfterSetup({
    seed: "incident-log",
    corpDeck,
    runnerDeck: withProtection
      ? {
          ...DEMO_DECKS.demo_runner_001,
          cards: [
            ...DEMO_DECKS.demo_runner_001.cards.filter((c) => c.id !== 373),
            { id: 373, quantity: 1 },
          ],
        }
      : DEMO_DECKS.demo_runner_001,
    traceRulesProfile: profile,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  for (const id of [...state.corp.hq]) {
    removeEverywhere(state, id);
    state.corp.rd.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
  }
  const sources = Object.values(state.cardInstances)
    .filter((c) => c.definitionId === CARD)
    .map((c) => c.instanceId);
  for (const id of sources) {
    removeEverywhere(state, id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  const ice = putCorpIceOnServer(state, "hq", 449);
  state.corp.credits = 1;
  state.runner.credits = 0;
  return { state, sources, ice };
}
export function ready(
  outcome: "success" | "ended" | "aborted" | "none" = "aborted",
  profile: TraceRulesProfile = "modern_open",
  strained = true,
) {
  const f = fixture(profile);
  let state = endTurn(f.state, "corp");
  if (outcome !== "none") state = run(state, outcome);
  state = endTurn(state, "runner");
  state.corp.credits = 1;
  if (strained) state.cardInstances[f.ice]!.counters = { strain: 1 };
  return { ...f, state };
}
export function operation(state: GameState) {
  return getLegalActions(state, "corp").find(
    (a) =>
      a.type === "play_operation" &&
      state.cardInstances[a.source]?.definitionId === CARD,
  );
}
export function play(state: GameState) {
  const action = operation(state);
  if (!action) throw Error("incident_log_operation_missing");
  return apply(state, action);
}
export function finishTrace(
  state: GameState,
  corpBid = 0,
  runnerBid = 0,
): GameState {
  for (let i = 0; state.trace && i < 10; i++) {
    const choice = state.pendingChoice;
    if (!choice) throw Error("incident_log_trace_choice_missing");
    const option =
      choice.kind === "bid_amount"
        ? choice.options.find(
            (o) => o.value === (choice.side === "corp" ? corpBid : runnerBid),
          )
        : choice.options.find(
            (o) =>
              ["pass", "no_base_link"].includes(o.id) || o.value === "pass",
          );
    if (!option)
      throw Error(
        "incident_log_trace_option_missing:" + JSON.stringify(choice),
      );
    state = choose(state, option.id);
  }
  if (state.trace) throw Error("incident_log_trace_unfinished");
  return state;
}
