import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
} from "../../../packages/engine/src/index";
import {
  apply,
  putCorpIceOnServer,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
} from "../../../packages/shared/src/index";

import { cardSpec as operationSpec } from "../../../packages/cards/src/specs/maintenance-window/mw_c690_security-pays.card-spec";

export const VISITOR_TRANSFER = operationSpec.identity.cardDefinitionId;
export const visitorCorpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  id: "visitor-transfer-corp",
  cards: [
    ...DEMO_DECKS.demo_corp_001.cards,
    { id: VISITOR_TRANSFER, quantity: 3 },
    { id: 491, quantity: 1 },
  ],
};

export function visitorFixture(): GameState {
  let state = createGameAfterSetup({
    seed: "visitor-transfer",
    corpDeck: visitorCorpDeck,
    runnerDeck: DEMO_DECKS.demo_runner_001,
  });
  state = apply(state, "corp", (a) => a.type === "mandatory_draw");
  for (const id of state.corp.hq) {
    state.cardInstances[id]!.zone = { side: "corp", zone: "rd" };
    state.corp.rd.push(id);
  }
  state.corp.hq = [];
  for (const id of [...state.corp.rd]) {
    if (state.cardInstances[id]!.definitionId !== VISITOR_TRANSFER) continue;
    state.corp.rd = state.corp.rd.filter((other) => other !== id);
    state.corp.hq.push(id);
    state.cardInstances[id]!.zone = { side: "corp", zone: "hq" };
  }
  state.corp.credits = 0;
  state.runner.credits = 5;
  return state;
}

export function submit(state: GameState, action: LegalAction) {
  return applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
}

export function operation(state: GameState) {
  return getLegalActions(state, "corp").find(
    (a) =>
      a.type === "play_operation" &&
      state.cardInstances[a.source]?.definitionId === VISITOR_TRANSFER,
  );
}

export function runnerTurnAfterRun(
  initial: GameState,
  outcome: "none" | "successful" | "aborted" | "stopped" = "aborted",
): GameState {
  let state = apply(initial, "corp", (a) => a.type === "end_turn");
  if (outcome !== "none") {
    if (outcome !== "successful") {
      const ice = putCorpIceOnServer(state, "archives", 491);
      state.cardInstances[ice]!.rezzed = outcome === "stopped";
      state.cardInstances[ice]!.faceup = outcome === "stopped";
    }
    state = apply(
      state,
      "runner",
      (a) => a.type === "start_run" && a.payload?.serverId === "archives",
    );
    for (let step = 0; state.run && step < 20; step++) {
      const actions = [
        ...getLegalActions(state, "runner"),
        ...getLegalActions(state, "corp"),
      ];
      const next =
        (outcome === "aborted"
          ? actions.find((a) => a.type === "jack_out")
          : undefined) ??
        actions.find((a) =>
          ["decline_rez", "continue_run", "access_card"].includes(a.type),
        );
      if (!next)
        throw new Error(
          "Missing visitor fixture run action: " + state.timingPoint,
        );
      const result = submit(state, next);
      if (!result.ok) throw new Error(result.error.message);
      state = result.state;
    }
    if (state.run) throw new Error("Visitor fixture run did not finish");
  }
  return state;
}

export function afterRunnerTurn(
  initial: GameState,
  outcome: "none" | "successful" | "aborted" | "stopped" = "aborted",
): GameState {
  const runner = runnerTurnAfterRun(initial, outcome);
  const state = apply(runner, "runner", (a) => a.type === "end_turn");
  return apply(state, "corp", (a) => a.type === "mandatory_draw");
}
