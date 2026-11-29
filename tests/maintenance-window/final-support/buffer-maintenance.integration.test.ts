import { expect, it } from "vitest";
import {
  createGameAfterSetup,
  getLegalActions,
  hashState,
  replayEvents,
} from "../../../packages/engine/src/index";
import {
  moveRunnerCardToGrip,
  putCorpIceOnServer,
  toRunnerTurnFromCorpMain,
  encounterIce,
} from "../../../packages/engine/src/test-fixtures/mechanic-smoke-fixtures";
import { DEMO_DECKS } from "../../../packages/shared/src/index";
import { apply, offered } from "./fixture";

function fixture() {
  let state = createGameAfterSetup({
    seed: "finite-bank-and-maintenance-integration",
    runnerDeck: {
      ...DEMO_DECKS.demo_runner_001,
      cards: [
        ...DEMO_DECKS.demo_runner_001.cards,
        { id: 668, quantity: 2 },
        { id: 660, quantity: 2 },
      ],
    },
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [...DEMO_DECKS.demo_corp_001.cards, { id: 98, quantity: 2 }],
    },
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  state.runner.credits = 30;
  state.corp.credits = 30;
  putCorpIceOnServer(state, "hq", 98);
  state = toRunnerTurnFromCorpMain(state);
  const bank = moveRunnerCardToGrip(state, 668);
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === bank,
    ),
  );
  const breaker = moveRunnerCardToGrip(state, 660);
  state = apply(
    state,
    offered(
      state,
      "runner",
      (a) => a.type === "install_card" && a.source === breaker,
    ),
  );
  state.runner.credits = 0;
  return { state, bank, breaker };
}

it("pays an actual maintenance break from the finite breaker bank before shutting down Nightjar", () => {
  const f = fixture(),
    before = structuredClone(f.state);
  let state = encounterIce(f.state, "hq", 98);
  const action = offered(
    state,
    "runner",
    (a) =>
      a.type === "break_subroutine" &&
      a.source === f.breaker &&
      a.costs.some((c) => c.maintenanceSourceCardId === f.breaker),
  );
  expect(state.runner.credits).toBe(0);
  expect(state.cardInstances[f.bank]!.counters?.bit).toBe(3);
  state = apply(state, action);
  expect(state.cardInstances[f.bank]!.counters?.bit).toBe(2);
  expect(state.runner.credits).toBe(0);
  expect(state.cardInstances[f.breaker]!.maintenance).toBe(true);
  expect(
    getLegalActions(state, "runner").some(
      (a) =>
        a.source === f.breaker &&
        ["break_subroutine", "pump_breaker"].includes(a.type),
    ),
  ).toBe(false);
  const replay = replayEvents(
    before,
    state.eventLog.slice(before.eventLog.length),
  );
  if (!replay.ok) throw Error(JSON.stringify(replay.errors));
  expect(hashState(replay.state)).toBe(hashState(state));
});

it("does not spend the same purpose bank on a normal repair outside a run", () => {
  const f = fixture();
  f.state.cardInstances[f.breaker]!.maintenance = true;
  expect(f.state.cardInstances[f.bank]!.counters?.bit).toBe(3);
  expect(
    getLegalActions(f.state, "runner").some(
      (a) => a.type === "repair_card" && a.source === f.breaker,
    ),
  ).toBe(false);
});
