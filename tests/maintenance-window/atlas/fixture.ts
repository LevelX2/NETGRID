import { expect } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  putCorpIceCopyOnServer,
  toRunnerTurnFromCorpMain,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import type { GameState } from "../../../packages/shared/src/index";
export { apply, choose, offer } from "../switchyard/fixture";
import { apply, choose, offer } from "../switchyard/fixture";

export const corpDeck = {
  ...ONR_V1_1_2K_CORP_DECK,
  cards: [
    ...ONR_V1_1_2K_CORP_DECK.cards.filter(
      (c) => ![699, 491, 622, 652, 638, 541].includes(c.id),
    ),
    { id: 699, quantity: 3 },
    { id: 491, quantity: 4 },
    { id: 622, quantity: 2 },
    { id: 652, quantity: 1 },
    { id: 638, quantity: 1 },
    { id: 541, quantity: 1 },
  ],
};
export function main(
  options: {
    copies?: number;
    targets?: number;
    hidden?: boolean;
    targetDefinition?: number;
    fort?: "rd" | "archives";
  } = {},
) {
  let state = createGameAfterSetup({
    seed: "atlas-native",
    corpDeck,
    runnerDeck: ONR_V1_1_2K_RUNNER_DECK,
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.corp.credits = 100;
  state.runner.credits = 100;
  const fort = options.fort ?? "rd";
  const targets = Array.from({ length: options.targets ?? 2 }, () =>
    putCorpIceCopyOnServer(state, fort, options.targetDefinition ?? 491),
  );
  const sources = Array.from({ length: options.copies ?? 1 }, () =>
    putCorpIceCopyOnServer(state, fort, 699),
  );
  for (const id of [...targets, ...sources]) {
    state.cardInstances[id]!.rezzed = true;
    state.cardInstances[id]!.faceup = true;
  }
  if (options.hidden && targets[0]) {
    state.cardInstances[targets[0]]!.rezzed = false;
    state.cardInstances[targets[0]]!.faceup = false;
  }
  return { state, fort, targets, sources };
}
export function start(f: ReturnType<typeof main>) {
  const initial = toRunnerTurnFromCorpMain(f.state);
  const state = apply(
    initial,
    offer(
      initial,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === f.fort,
    ),
  );
  return { ...f, initial, state };
}
export function overload(state: GameState, sourceId?: string) {
  const option = state.pendingChoice?.options.find(
    (o) =>
      o.id.startsWith("ice_strength_") &&
      (!sourceId || o.metadata?.sourceCardInstanceId === sourceId),
  );
  if (!option) throw Error("No run-start overload");
  return choose(state, option.id);
}
export function strength(state: GameState, id: string) {
  return getPlayerView(state, "corp")
    .servers.flatMap((s) => s.ice)
    .find((c) => c.instanceId === id)!.strength;
}
export function finish(state: GameState, jack = false): GameState {
  for (let i = 0; state.run && i < 30; i++) {
    const actions = [
      ...getLegalActions(state, "corp"),
      ...getLegalActions(state, "runner"),
    ];
    const action =
      (jack ? actions.find((a) => a.type === "jack_out") : undefined) ??
      actions.find((a) => a.type === "decline_rez") ??
      actions.find((a) => a.type === "continue_run") ??
      actions.find((a) => a.type === "access_card");
    if (!action)
      throw Error(
        "Unexpected run window: " +
          actions.map((a) => a.type + ":" + a.label).join("|"),
      );
    state = apply(state, action);
  }
  expect(state.run).toBeUndefined();
  return state;
}
export function assertReplay(initial: GameState, state: GameState) {
  const result = replayEvents(
    initial,
    state.eventLog.slice(initial.eventLog.length),
  );
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(state));
}
