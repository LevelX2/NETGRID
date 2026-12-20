import {
  applyAction,
  createCorpTurnForecast,
  createGameAfterSetup,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import { DEMO_DECKS, type GameState, type LegalAction } from "@netgrid/shared";
import { expect, it } from "vitest";
import {
  nativeInput,
  offered,
} from "../../../../tests/maintenance-window/final-support/fixture";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const agendaDefinition = 588;
const accountsReceivable = 493;

function play(state: GameState, action: LegalAction): GameState {
  expect(action.side).toBe(state.activeSide);
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  const bound = offered(
    state,
    action.side,
    (a) => a.actionId === action.actionId,
  );
  expect({
    side: bound.side,
    type: bound.type,
    source: bound.source,
    stateVersion: bound.expiresAtStateVersion,
    costs: bound.costs,
  }).toEqual({
    side: action.side,
    type: action.type,
    source: action.source,
    stateVersion: action.expiresAtStateVersion,
    costs: action.costs,
  });
  const result = applyAction(state, {
    matchId: state.matchId,
    side: action.side,
    actionId: action.actionId,
    clientKnownStateVersion: state.stateVersion,
  });
  if (!result.ok) throw Error(`${result.error.code}: ${result.error.message}`);
  expect(validateGameState(result.state).ok).toBe(true);
  expect(result.event.stateHashAfter).toBe(hashState(result.state));
  return result.state;
}

function position(credits: number, clicks: number) {
  let state = createGameAfterSetup({
    seed: "native-corp-income-before-install",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (c) => c.id !== agendaDefinition && c.id !== accountsReceivable,
        ),
        { id: agendaDefinition, quantity: 1 },
        { id: accountsReceivable, quantity: 2 },
      ],
    },
  });
  state = play(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(credits)
    .withCorpHqSize(0)
    .withCorpCardInHq(agendaDefinition);
  state.corp.clicks = clicks;
  const agenda = state.corp.hq[0]!;
  const drawn = state.corp.rd.find(
    (id) => state.cardInstances[id]?.definitionId === accountsReceivable,
  )!;
  expect(drawn).toBeDefined();
  state.corp.rd = [drawn, ...state.corp.rd.filter((id) => id !== drawn)];
  // Replay begins at the explicitly constructed synthetic checkpoint.
  state.eventLog = [];
  expect(validateGameState(state).ok).toBe(true);
  return { state, agenda, drawn };
}

type Path = "credit" | "hold" | "execute";
function exercise(start: ReturnType<typeof position>, path: Path) {
  const { agenda, drawn } = start;
  const initial = structuredClone(start.state);
  let current = structuredClone(initial);
  let price = 0;
  let gross = 0;
  let payable: boolean | undefined;
  const isOperation = (a: LegalAction) =>
    a.type === "play_operation" && a.source === drawn;
  if (path === "credit") {
    current = play(
      current,
      offered(current, "corp", (a) => a.type === "gain_credit"),
    );
  } else {
    const draw = offered(current, "corp", (a) => a.type === "draw_card");
    expect(createCorpTurnForecast(current, true).start(draw.actionId)).toEqual({
      known: false,
      reason: "information_boundary",
    });
    current = play(current, draw);
    expect(current.corp.hq).toEqual([agenda, drawn]);
    const operation = nativeInput(current, "corp").legalActions.find(
      isOperation,
    );
    payable = !!operation;
    expect(payable).toBe(initial.corp.credits >= 5);
    if (path === "execute" && operation) {
      const forecast = createCorpTurnForecast(current, true);
      expect(forecast.version).toBe(current.stateVersion);
      const step = forecast.start(operation.actionId);
      expect(step.known).toBe(true);
      if (!step.known) throw Error(step.reason);
      price = operation.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
      gross = Number(operation.payload?.gainCreditsAmount);
      expect([price, gross]).toEqual([5, 9]);
      current = play(current, operation);
      expect(current.corp.credits).toBe(initial.corp.credits - price + gross);
      expect(step.view.own.credits).toBe(current.corp.credits);
      expect(step.view.own.clicks).toBe(current.corp.clicks);
      expect(step.view.own.gripOrHq.map((c) => c.instanceId)).toEqual(
        current.corp.hq,
      );
      expect(current.corp.archives).toContain(drawn);
      const next = nativeInput(current, "corp").legalActions.find(
        (a) =>
          a.type === "install_card" &&
          a.source === agenda &&
          a.payload?.serverId === "new_remote",
      );
      expect(
        step.continuations.some(
          (c) =>
            c.type === "install_card" &&
            c.source === agenda &&
            c.server === "new_remote",
        ),
      ).toBe(!!next);
      if (next)
        expect(step.continuations.some((c) => c.matches(next))).toBe(true);
      expect(step.runnerWindow.complete).toBe(true);
    }
  }

  const install = nativeInput(current, "corp").legalActions.find(
    (a) =>
      a.type === "install_card" &&
      a.source === agenda &&
      a.payload?.serverId === "new_remote",
  );
  if (install) {
    const projected = createCorpTurnForecast(current, true).start(
      install.actionId,
    );
    expect(projected.known).toBe(true);
    current = play(current, install);
    if (projected.known) {
      expect(projected.view.own.credits).toBe(current.corp.credits);
      expect(projected.view.own.clicks).toBe(current.corp.clicks);
      expect(projected.view.own.gripOrHq.map((c) => c.instanceId)).toEqual(
        current.corp.hq,
      );
    }
  }
  const clicksBeforeEnd = current.corp.clicks;
  const runnerWindow = createCorpTurnForecast(current, true).wait();
  current = play(
    current,
    offered(current, "corp", (a) => a.type === "end_turn"),
  );
  const server = current.corp.servers.find((s) => s.root.includes(agenda));
  expect(current.activeSide).toBe("runner");
  if (!runnerWindow.complete) throw Error(runnerWindow.reason);
  expect(runnerWindow.projectedView.own.credits).toBe(current.corp.credits);
  expect(
    runnerWindow.projectedView.own.gripOrHq.map((c) => c.instanceId),
  ).toEqual(current.corp.hq);
  const replay = replayEvents(initial, current.eventLog);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(current));
  return {
    cash: current.corp.credits,
    clicksBeforeEnd,
    price,
    gross,
    payable,
    agendaWhere:
      server?.id ?? (current.corp.hq.includes(agenda) ? "hq" : "missing"),
    drawnInHq: current.corp.hq.includes(drawn),
    hq: current.corp.hq.length,
    remainingAfterThreeAdvances: server ? current.corp.credits - 3 : undefined,
  };
}

it.each([4, 5])(
  "compares gain, hold and the exact drawn copy with %s credits",
  (credits) => {
    const initial = position(credits, 3);
    const a = exercise(initial, "credit");
    const b = exercise(initial, "hold");
    const c = exercise(initial, "execute");
    expect(a).toMatchObject({
      cash: credits + 1,
      clicksBeforeEnd: 1,
      agendaWhere: "r1",
      drawnInHq: false,
      hq: 0,
      remainingAfterThreeAdvances: credits - 2,
    });
    expect(b).toMatchObject({
      cash: credits,
      clicksBeforeEnd: 1,
      agendaWhere: "r1",
      drawnInHq: true,
      hq: 1,
      remainingAfterThreeAdvances: credits - 3,
    });
    expect(c).toMatchObject(
      credits === 5
        ? {
            cash: 9,
            clicksBeforeEnd: 0,
            agendaWhere: "r1",
            drawnInHq: false,
            hq: 0,
            price: 5,
            gross: 9,
            payable: true,
            remainingAfterThreeAdvances: 6,
          }
        : { ...b, payable: false },
    );
  },
);

it("distinguishes an affordable operation from time to install the agenda", () => {
  const initial = position(5, 2);
  expect(exercise(initial, "execute")).toMatchObject({
    payable: true,
    price: 5,
    gross: 9,
    cash: 9,
    clicksBeforeEnd: 0,
    agendaWhere: "hq",
    drawnInHq: false,
    hq: 1,
  });
});
