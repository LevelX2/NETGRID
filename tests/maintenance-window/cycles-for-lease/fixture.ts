import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type ServerId,
} from "../../../packages/shared/src/index";
import { toRunnerTurnFromCorpMain } from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export {
  apply,
  offer,
  choose,
  assertReplay,
} from "../repair-reactive-group/fixture";
import { apply, offer } from "../repair-reactive-group/fixture";

export const CARD = 706;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "cycles-for-lease-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: CARD, quantity: 3 },
    { id: 637, quantity: 1 },
    { id: 541, quantity: 1 },
    { id: 449, quantity: 1 },
  ],
};
export function fixture(ids = [CARD], rezzed = true) {
  let state = createGameAfterSetup({
    seed: "cycles-for-lease",
    corpDeck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 30;
  state.runner.credits = 30;
  state.corp.clicks = 8; // Bounded setup budget before the native replay fragment.
  const sources: string[] = [];
  const servers: Exclude<ServerId, "new_remote">[] = [];
  for (const id of ids) {
    const source = [...state.corp.hq, ...state.corp.rd].find(
      (ref) => state.cardInstances[ref]!.definitionId === id,
    );
    if (!source) throw Error("Unused source missing");
    state.corp.hq = state.corp.hq.filter((ref) => ref !== source);
    state.corp.rd = state.corp.rd.filter((ref) => ref !== source);
    state.corp.hq.push(source);
    state.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
    const installedState = apply(
      state,
      offer(
        state,
        "corp",
        (a) =>
          a.type === "install_card" &&
          a.source === source &&
          a.payload?.serverId === "new_remote",
      ),
    );
    const zone = installedState.cardInstances[source]!.zone;
    state = installedState;
    if (zone.zone !== "serverRoot") throw Error("Expected installed root");
    sources.push(source);
    servers.push(zone.serverId);
    if (rezzed) state = rez(state, source);
  }
  return { state, sources, servers };
}
export function rez(state: GameState, source: string) {
  return apply(
    state,
    offer(state, "corp", (a) => a.type === "rez_card" && a.source === source),
  );
}
export function runnerTurn(state: GameState) {
  return toRunnerTurnFromCorpMain(state);
}
export function endRunnerTurn(state: GameState) {
  while (state.runner.clicks > 0)
    state = apply(
      state,
      offer(state, "runner", (a) => a.type === "gain_credit"),
    );
  return apply(
    state,
    offer(state, "runner", (a) => a.type === "end_turn"),
  );
}
export function nextRunnerTurn(state: GameState) {
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  return runnerTurn(state);
}
export function run(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote">,
  abort = false,
) {
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === serverId,
    ),
  );
  for (let i = 0; i < 30 && state.run; i++) {
    const actions = getLegalActions(state, state.activeSide);
    const next = abort ? actions.find((a) => a.type === "jack_out") : undefined;
    const action =
      next ??
      actions.find((a) =>
        [
          "continue_run",
          "decline_rez",
          "access_card",
          "decline_trash",
          "steal_agenda",
        ].includes(a.type),
      );
    if (!action)
      throw Error(
        "Missing native run continuation: " + JSON.stringify(actions),
      );
    state = apply(state, action);
    if (state.pendingChoice) throw Error("Unexpected run choice");
  }
  if (state.run) throw Error("Run did not finish");
  return state;
}
