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
import { apply, offer } from "../repair-reactive-group/fixture";
export {
  apply,
  offer,
  choose,
  assertReplay,
} from "../repair-reactive-group/fixture";
export { endRunnerTurn, nextRunnerTurn } from "../cycles-for-lease/fixture";
export const CARD = 1233;
export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "anika-native",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: CARD, quantity: 3 },
    { id: 583, quantity: 1 },
    { id: 541, quantity: 1 },
    { id: 449, quantity: 2 },
    { id: 445, quantity: 1 },
  ],
};
export function base() {
  let state = createGameAfterSetup({
    seed: "anika",
    corpDeck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 30;
  state.corp.clicks = 12;
  state.runner.credits = 30;
  return state;
}
export function install(
  state: GameState,
  id = CARD,
  serverId: ServerId = "hq",
  active = true,
) {
  const source = [...state.corp.hq, ...state.corp.rd].find(
    (ref) => state.cardInstances[ref]!.definitionId === id,
  );
  if (!source) throw Error("Unused source missing: " + id);
  state.corp.hq = state.corp.hq.filter((ref) => ref !== source);
  state.corp.rd = state.corp.rd.filter((ref) => ref !== source);
  state.corp.hq.push(source);
  state.cardInstances[source]!.zone = { side: "corp", zone: "hq" };
  state = apply(
    state,
    offer(
      state,
      "corp",
      (a) =>
        a.type === "install_card" &&
        a.source === source &&
        a.payload?.serverId === serverId,
    ),
  );
  if (active && !state.cardInstances[source]!.rezzed)
    state = rez(state, source);
  return { state, source };
}
export function rez(state: GameState, source: string) {
  return apply(
    state,
    offer(state, "corp", (a) => a.type === "rez_card" && a.source === source),
  );
}
export function fixture(count = 1, active = true, investment = false) {
  let state = base();
  state = install(state, 449, "hq", false).state;
  state = install(state, 449, "rd", false).state;
  const sources: string[] = [];
  for (let i = 0; i < count; i++) {
    const installed = install(state, CARD, "hq", active);
    state = installed.state;
    sources.push(installed.source);
  }
  let bank: string | undefined;
  if (investment) {
    const installed = install(state, 541, "new_remote");
    state = installed.state;
    bank = installed.source;
  }
  state = toRunnerTurnFromCorpMain(state);
  state.runner.clicks = 12; // Explicit scenario budget, before replay starts.
  return { state, sources, bank };
}
export function run(
  state: GameState,
  serverId: Exclude<ServerId, "new_remote"> = "hq",
  abort = true,
) {
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === serverId,
    ),
  );
  for (
    let i = 0;
    i < 40 && state.run && !state.pendingCorpCreditGainReplacement;
    i++
  ) {
    const actions = getLegalActions(state, state.activeSide);
    const action =
      (abort ? actions.find((a) => a.type === "jack_out") : undefined) ??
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
      throw Error("Run continuation missing: " + JSON.stringify(actions));
    state = apply(state, action);
  }
  if (state.run && !state.pendingChoice) throw Error("Unfinished run");
  return state;
}
