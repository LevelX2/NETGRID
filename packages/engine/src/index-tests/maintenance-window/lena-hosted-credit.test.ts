import { expect, it } from "vitest";
import { createGameAfterSetup, getLegalActions, hashState, replayEvents } from "../../index";
import type { GameState } from "@netgrid/shared";
import {
  apply,
  applyChoice,
  moveRunnerCardCopyToGrip,
  ONR_V1_1_2K_CORP_DECK,
  ONR_V1_1_2K_RUNNER_DECK,
  toCorpTurnFromRunnerMain,
  toRunnerTurn,
  toRunnerTurnFromCorpMain,
} from "../../test-fixtures/mechanic-smoke-fixtures";

const LENA = 717;

function finishArchivesRun(state: GameState) {
  for (let i = 0; state.run && i < 8; i++) {
    if (state.pendingChoice)
      state = applyChoice(state, state.pendingChoice.side, state.pendingChoice.options[0]!.id);
    else {
      const offer = getLegalActions(state, state.activeSide).find(
        (action) => ["jack_out", "continue_run", "access_next_card", "end_access"].includes(action.type),
      );
      if (!offer) throw Error("Archives fixture lacks an ordinary end-of-run offer.");
      state = apply(state, offer.side, (action) => action.actionId === offer.actionId);
    }
  }
  expect(state.run).toBeUndefined();
  return state;
}

it("banks at most one credit per Lena on actual run start and pays only installed banks next turn", () => {
  let state = toRunnerTurn(createGameAfterSetup({
    seed: "mw-r47-run-start",
    corpDeck: ONR_V1_1_2K_CORP_DECK,
    runnerDeck: {
      ...ONR_V1_1_2K_RUNNER_DECK,
      cards: [...ONR_V1_1_2K_RUNNER_DECK.cards.filter((card) => card.id !== LENA), { id: LENA, quantity: 3 }],
    },
  }));
  const install = () => {
    const source = moveRunnerCardCopyToGrip(state, LENA);
    state = apply(state, "runner", (action) => action.type === "install_card" && action.source === source);
    return source;
  };
  state.runner.clicks = 8;
  const first = install();
  const second = install();
  const start = () => apply(state, "runner", (action) => action.type === "start_run" && action.payload?.serverId === "archives");
  const credits = state.runner.credits;
  const beforeFirst = structuredClone(state);
  state = start();
  expect(state.pendingChoice?.source).toMatch(/^runner_run_start.order:/);
  state = applyChoice(state, "runner", state.pendingChoice!.options[0]!.id);
  expect(state.runner.credits).toBe(credits);
  expect([first, second].map((id) => state.cardInstances[id]!.counters?.bit)).toEqual([1, 1]);
  const firstReplay = replayEvents(beforeFirst, state.eventLog.slice(beforeFirst.eventLog.length));
  expect(firstReplay).toMatchObject({ ok: true, actualFinalStateHash: hashState(state) });
  state = finishArchivesRun(state);
  const beforeSecond = state.runner.credits;
  state = start();
  expect(state.runner.credits).toBe(beforeSecond);
  expect([first, second].map((id) => state.cardInstances[id]!.counters?.bit)).toEqual([1, 1]);
  state = finishArchivesRun(state);
  const late = install();
  const beforeTurnStart = structuredClone(state);
  state = toRunnerTurnFromCorpMain(toCorpTurnFromRunnerMain(state));
  expect([first, second, late].map((id) => state.cardInstances[id]!.counters?.bit ?? 0)).toEqual([0, 0, 0]);
  expect(state.runner.credits).toBe(beforeTurnStart.runner.credits + 2);
  expect(replayEvents(beforeTurnStart, state.eventLog.slice(beforeTurnStart.eventLog.length))).toMatchObject(
    { ok: true, actualFinalStateHash: hashState(state) },
  );
});
