import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import { DEMO_DECKS, type GameState } from "../../../packages/shared/src/index";
import {
  moveRunnerCardToGrip,
  toRunnerTurnFromCorpMain,
  putCorpRootInRemote,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, choose, offer, assertReplay } from "../mule/fixture";
export { apply, choose, offer, assertReplay };

export const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "field-budget-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: 727, quantity: 3 },
    { id: 541, quantity: 1 },
  ],
};
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "field-budget-runner",
  cards: [...DEMO_DECKS.demo_runner_001.cards, { id: 333, quantity: 1 }],
};
export function fixture({
  tags = 0,
  credits = 2,
  grip = 5,
  copies = 1,
  prevention = false,
  investment = false,
} = {}) {
  let state = createGameAfterSetup({
    seed: "field-budget-native",
    corpDeck,
    runnerDeck,
  });
  state = apply(state, offer(state, "corp", "mandatory_draw"));
  if (prevention) {
    state = toRunnerTurnFromCorpMain(state);
    state.runner.credits = 20;
    const fridge = moveRunnerCardToGrip(state, 333);
    state = apply(
      state,
      offer(state, "runner", "install_card", (a) => a.source === fridge),
    );
    state = apply(state, offer(state, "runner", "end_turn"));
    state = apply(state, offer(state, "corp", "mandatory_draw"));
  }
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
  for (let i = 0; i < copies; i++) {
    const id = state.corp.rd.find(
      (id) => state.cardInstances[id]!.definitionId === 727,
    );
    if (!id) throw Error("field_budget_fixture_copy_missing");
    state.corp.rd = state.corp.rd.filter((other) => other !== id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  for (const id of state.runner.grip) {
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
    state.runner.stack.push(id);
  }
  state.runner.grip = state.runner.stack.splice(0, grip);
  for (const id of state.runner.grip)
    state.cardInstances[id]!.zone = { side: "runner", zone: "grip" };
  if (investment) {
    const firm = putCorpRootInRemote(state, 541);
    state.cardInstances[firm]!.rezzed = true;
    state.cardInstances[firm]!.faceup = true;
  }
  state.corp.credits = credits;
  state.runner.tags = tags;
  return state;
}
export function modes(state: GameState) {
  return getLegalActions(state, "corp").filter(
    (a) =>
      a.type === "play_operation" &&
      state.cardInstances[a.source]?.definitionId === 727,
  );
}
export function play(state: GameState, effect: "gain_credits" | "damage") {
  const action = modes(state).find(
    (a) => a.payload?.cardImplementationEffectKind === effect,
  );
  if (!action) throw Error("field_budget_mode_missing:" + effect);
  return apply(state, action);
}
export function prevent(state: GameState, amount: number) {
  for (let i = 0; i < amount; i++) {
    const option = state.pendingChoice!.options.find((o) => o.id !== "pass")!;
    state = choose(state, option.id);
  }
  if (state.pendingChoice) state = choose(state, "pass");
  return state;
}
