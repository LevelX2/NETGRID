import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  toRunnerTurn,
  putCorpIceOnServer,
  putCorpIceCopyOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
export { apply, offer, assertReplay } from "../repair-reactive-group/fixture";
import { apply, offer } from "../repair-reactive-group/fixture";

export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards.filter(
      (c) => ![714, 686, 631].includes(c.id),
    ),
    { id: 714, quantity: 2 },
    { id: 686, quantity: 1 },
    { id: 631, quantity: 1 },
  ],
};
export function fixture(
  copies = 1,
  polymorph = false,
  twoIce = false,
  additionalRunnerCards: readonly number[] = [],
) {
  let state = toRunnerTurn(
    createGameAfterSetup({
      seed: "cavitation-native",
      matchId: "cavitation-native",
      runnerDeck: {
        ...runnerDeck,
        cards: [
          ...runnerDeck.cards,
          ...additionalRunnerCards.map((id) => ({ id, quantity: 1 })),
        ],
      },
      corpDeck: {
        ...DEMO_DECKS.demo_corp_001,
        cards: [
          ...DEMO_DECKS.demo_corp_001.cards.filter(
            (c) => ![446, 702, 708].includes(c.id),
          ),
          { id: 446, quantity: 3 },
          { id: 702, quantity: 1 },
          { id: 708, quantity: 1 },
        ],
      },
    }),
  );
  state.runner.credits = 50;
  state.corp.credits = 50;
  state.runner.clicks = 8;
  const inner = putCorpIceOnServer(state, "hq", 446);
  const ice = twoIce ? putCorpIceCopyOnServer(state, "hq", 446) : inner;
  const sources: string[] = [];
  let derezSource = "";
  for (const id of [
    631,
    ...Array<number>(copies).fill(714),
    ...(polymorph ? [686] : []),
  ]) {
    const cardId = [...state.runner.grip, ...state.runner.stack].find(
      (c) => state.cardInstances[c]!.definitionId === id,
    )!;
    state.runner.grip = state.runner.grip.filter((c) => c !== cardId);
    state.runner.stack = state.runner.stack.filter((c) => c !== cardId);
    state.runner.grip.unshift(cardId);
    Object.assign(state.cardInstances[cardId]!, {
      zone: { side: "runner", zone: "grip" },
      faceup: true,
      rezzed: true,
    });
    state = apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "install_card" && a.source === cardId,
      ),
    );
    if (id === 714) sources.push(cardId);
    if (id === 686) derezSource = cardId;
  }
  return { state, sources, source: sources[0]!, derezSource, ice, inner };
}
export function counters(state: GameState, source?: string) {
  return getLegalActions(state, "runner").filter(
    (a) =>
      a.payload?.runnerUtilityAbility ===
        "add_counters_to_fully_broken_passed_ice" &&
      (!source || a.source === source),
  );
}
export function pass(state: GameState) {
  return apply(
    state,
    offer(state, state.activeSide, (a) => a.type === "continue_run"),
  );
}
export function breakAndPass(state: GameState) {
  for (let n = 0; n < 20; n++) {
    const actions = getLegalActions(state, "runner");
    const action = actions.find((a) => a.type === "break_subroutine");
    if (action) {
      state = apply(state, action);
      continue;
    }
    const pump = actions.find((a) => a.type === "pump_breaker");
    if (pump && state.run!.brokenSubroutineIndexes.length === 0) {
      state = apply(state, pump);
      continue;
    }
    return pass(state);
  }
  throw Error("Full break did not complete");
}
export function fullyBroken(f: ReturnType<typeof fixture>) {
  return breakAndPass(startEncounter(f.state));
}
export function startEncounter(state: GameState) {
  return nextEncounter(
    apply(
      state,
      offer(
        state,
        "runner",
        (a) => a.type === "start_run" && a.payload?.serverId === "hq",
      ),
    ),
  );
}
export function nextEncounter(state: GameState) {
  for (let n = 0; n < 10 && state.run?.phase !== "encounter_ice"; n++) {
    const actions = getLegalActions(state, state.activeSide);
    const action =
      actions.find((a) => a.type === "rez_ice") ??
      actions.find((a) => a.type === "continue_run");
    if (!action) throw Error("Next encounter missing");
    state = apply(state, action);
  }
  return state;
}
