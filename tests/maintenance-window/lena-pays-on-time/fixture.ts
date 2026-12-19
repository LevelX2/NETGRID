import {
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  DEMO_DECKS,
  type GameState,
  type Side,
} from "../../../packages/shared/src/index";
import {
  putCorpIceOnServer,
  removeEverywhere,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { apply, offer, choose } from "../repair-reactive-group/fixture";
export {
  apply,
  offer,
  choose,
  assertReplay,
} from "../repair-reactive-group/fixture";

export const CARD = 717;
export const CLIENTS = 625;
export const PAWNSHOP = 392;
export const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  id: "lena-pays-on-time-runner",
  cards: [
    ...DEMO_DECKS.demo_runner_001.cards,
    { id: CARD, quantity: 3 },
    { id: CLIENTS, quantity: 1 },
    { id: PAWNSHOP, quantity: 1 },
  ],
};

export function fixture() {
  let state = createGameAfterSetup({
    seed: "lena-pays-on-time",
    runnerDeck,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 449, quantity: 1 }],
    },
  });
  state = apply(
    state,
    offer(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.runner.credits = 20;
  state.corp.credits = 20;
  for (const id of [...state.runner.grip]) {
    removeEverywhere(state, id);
    state.runner.stack.push(id);
    state.cardInstances[id]!.zone = { side: "runner", zone: "stack" };
  }
  const sources: string[] = [];
  for (const [id, instance] of Object.entries(state.cardInstances)) {
    if (![CARD, CLIENTS, PAWNSHOP].includes(instance.definitionId)) continue;
    removeEverywhere(state, id);
    state.runner.grip.push(id);
    instance.zone = { side: "runner", zone: "grip" };
    instance.faceup = true;
    instance.rezzed = true;
    if (instance.definitionId === CARD) sources.push(id);
  }
  const ice = putCorpIceOnServer(state, "hq", 449);
  return { state, sources, ice };
}

export function endTurn(state: GameState, side: Side): GameState {
  state = apply(
    state,
    offer(state, side, (a) => a.type === "end_turn"),
  );
  while (state.pendingChoice?.source === "discard_phase") {
    const choice = state.pendingChoice;
    state = apply(
      state,
      offer(state, side, (a) => a.type === "resolve_choice"),
      {
        choiceId: choice.choiceId,
        selectedOptionIds: choice.options
          .slice(0, choice.minSelections)
          .map((o) => o.id),
      },
    );
  }
  if (side === "runner")
    state = apply(
      state,
      offer(state, "corp", (a) => a.type === "mandatory_draw"),
    );
  return state;
}

export function install(state: GameState, id: string): GameState {
  return apply(
    state,
    offer(state, "runner", (a) => a.type === "install_card" && a.source === id),
  );
}

export function installDefinition(state: GameState, definitionId: number) {
  const id = state.runner.grip.find(
    (id) => state.cardInstances[id]!.definitionId === definitionId,
  );
  if (!id) throw Error("Missing installation source");
  return { state: install(state, id), source: id };
}

export function run(
  state: GameState,
  outcome: "success" | "ended" | "aborted",
) {
  state = apply(
    state,
    offer(
      state,
      "runner",
      (a) =>
        a.type === "start_run" &&
        a.payload?.serverId === (outcome === "success" ? "archives" : "hq"),
    ),
  );
  for (let step = 0; state.run && step < 30; step++) {
    if (
      state.pendingChoice?.source ===
      `runner_run_start.order:${state.run.runId}`
    ) {
      const option = state.pendingChoice.options.find(
        (item) =>
          "cardId" in item &&
          typeof item.cardId === "string" &&
          state.cardInstances[item.cardId]?.definitionId === CARD,
      );
      if (!option) throw Error("Lena missing from run-start order");
      state = choose(state, option.id);
      continue;
    }
    const actions = getLegalActions(state, state.activeSide);
    const action =
      actions.find(
        (a) =>
          (outcome === "aborted" && a.type === "jack_out") ||
          (outcome === "ended" && a.type === "rez_ice"),
      ) ??
      actions.find((a) =>
        [
          "continue_run",
          "decline_rez",
          "access_card",
          "decline_trash",
          "steal_agenda",
        ].includes(a.type),
      );
    if (!action) throw Error("Missing native run continuation");
    state = apply(state, action);
    if (state.pendingChoice) throw Error("Unexpected run choice");
  }
  if (state.run) throw Error("Run did not finish");
  return state;
}

export function paidTurn(ids = [CARD, CARD]) {
  const f = fixture();
  let state = endTurn(f.state, "corp");
  for (const definitionId of ids)
    state = installDefinition(state, definitionId).state;
  const before = state;
  state = run(state, "aborted");
  state = endTurn(endTurn(state, "runner"), "corp");
  return { ...f, before, state };
}

export function resolveIncomeOrder(state: GameState): GameState {
  while (state.pendingChoice?.source.startsWith("runner_start.order:")) {
    state = choose(state, state.pendingChoice.options[0]!.id);
  }
  return state;
}
