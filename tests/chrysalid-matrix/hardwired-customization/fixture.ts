import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  installRunnerHardwareForTest,
  putCorpRootInRemote,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  apply,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export {
  apply,
  assertReplay,
  offer,
} from "../../maintenance-window/repair-reactive-group/fixture";
export const hardwired = 1050;
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "hardwired-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: hardwired, quantity: 1 }],
};
const corpDeck = { ...DEMO_DECKS.demo_corp_001, id: "hardwired-corp" };
export function hardwiredFixture({
  installed = true,
  clicks,
  actionDebt = 0,
}: { installed?: boolean; clicks?: number; actionDebt?: number } = {}) {
  const matchId = `cm-hardwired-${installed}-${clicks}`;
  let state = createGameAfterSetup({
    matchId,
    seed: "cm-r013",
    corpDeck,
    runnerDeck,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  const asset = putCorpRootInRemote(state, 594);
  const source = installed
    ? installRunnerHardwareForTest(state, hardwired)
    : undefined;
  if (actionDebt > 0)
    state.runnerTurnFlags!.forgoNextActionsPending = actionDebt;
  state = toRunnerTurnFromCorpMain(state);
  if (clicks !== undefined || actionDebt === 0)
    state.runner.clicks = clicks ?? 0;
  state.runner.credits = 12;
  return { state, asset, source };
}
export function reachAccess(state: GameState, asset: string) {
  for (let i = 0; i < 16 && state.run; i++) {
    const actions = getLegalActions(state, state.activeSide);
    if (
      state.run.accessedCardId === asset &&
      actions.some((a) => a.type === "decline_trash")
    )
      return state;
    const next =
      actions.find((a) => a.type === "access_card") ??
      actions.find(
        (a) => a.type === "continue_run" || a.type === "decline_rez",
      );
    if (!next) throw Error("hardwired_access_remaining_action_missing");
    state = apply(state, next);
  }
  throw Error("hardwired_access_not_reached");
}
