import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
  validateGameState,
} from "../../../packages/engine/src/index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  moveRunnerCardCopyToGrip,
  toRunnerTurn,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  runnerMaintenancePayment,
  type GameState,
  type LegalAction,
  type PlayerAction,
} from "../../../packages/shared/src/index";

export const RESERVE = 715;
const additions = [715, 701, 677, 694, 689, 686, 660, 668];
export const runnerDeck = {
  ...ONR_V1_1_2K_RUNNER_DECK,
  cards: [
    ...ONR_V1_1_2K_RUNNER_DECK.cards.filter((c) => !additions.includes(c.id)),
    ...additions.map((id) => ({ id, quantity: 3 })),
  ],
};
export function offer(
  state: GameState,
  accepts: (a: LegalAction) => boolean,
  side: "runner" | "corp" = "runner",
) {
  const action = getLegalActions(state, side).find(accepts);
  if (!action) throw Error("Missing native action: " + accepts.toString());
  return action;
}
export function apply(
  state: GameState,
  action: LegalAction,
  selectedChoices?: PlayerAction["selectedChoices"],
) {
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
    ...(selectedChoices ? { selectedChoices } : {}),
  });
  if (!result.ok) throw Error(result.error.code + ": " + result.error.message);
  const validation = validateGameState(result.state);
  if (!validation.ok) throw Error(JSON.stringify(validation));
  return result.state;
}
export function start() {
  const state = toRunnerTurn(
    createGameAfterSetup({
      seed: "next-breakdown",
      runnerDeck,
      corpDeck: ONR_V1_1_2K_CORP_DECK,
    }),
  );
  state.runner.credits = 30;
  state.runner.clicks = 12;
  return state;
}
export function install(state: GameState, definition: number) {
  const id = moveRunnerCardCopyToGrip(state, definition);
  return {
    state: apply(
      state,
      offer(state, (a) => a.type === "install_card" && a.source === id),
    ),
    id,
  };
}
export function fixture(copies = 1, discount = false, reward = false) {
  let state = start();
  const sources: string[] = [];
  for (let i = 0; i < copies; i++) {
    const next = install(state, RESERVE);
    state = next.state;
    sources.push(next.id);
  }
  const target = install(state, 701);
  state = target.state;
  const second = install(state, 689);
  state = second.state;
  let pit: string | undefined;
  if (discount) {
    const next = install(state, 677);
    state = next.state;
    pit = next.id;
  }
  if (reward) {
    const next = install(state, 694);
    state = next.state;
  }
  // Controlled initial overload state; every tested payment uses native actions.
  state.cardInstances[target.id]!.maintenance = true;
  state.cardInstances[second.id]!.maintenance = true;
  state.runner.clicks = 4;
  return { state, sources, target: target.id, second: second.id, pit };
}
export function repair(state: GameState, target: string, amounts: number[]) {
  return offer(
    state,
    (a) =>
      a.type === "repair_card" &&
      a.source === target &&
      JSON.stringify(
        runnerMaintenancePayment(a)?.sources.map((p) => p.amount),
      ) === JSON.stringify(amounts),
  );
}
export function replay(before: GameState, after: GameState) {
  const result = replayEvents(
    before,
    after.eventLog.slice(before.eventLog.length),
  );
  if (!result.ok || result.actualFinalStateHash !== hashState(after))
    throw Error("Maintenance payment replay failed");
}
