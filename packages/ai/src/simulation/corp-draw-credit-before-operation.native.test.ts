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

const agendaDefinition = 588,
  operationDefinition = 493;
type Path = "A" | "B" | "C" | "D";
const credit = (a: LegalAction) =>
  a.type === "gain_credit" && a.source === "basic_action";

function apply(state: GameState, action: LegalAction) {
  expect(action.side).toBe(state.activeSide);
  expect(action.expiresAtStateVersion).toBe(state.stateVersion);
  expect(
    offered(state, action.side, (a) => a.actionId === action.actionId),
  ).toMatchObject({
    source: action.source,
    type: action.type,
    costs: action.costs,
    expiresAtStateVersion: state.stateVersion,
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

function position(cash: number, clicks: number) {
  let state = createGameAfterSetup({
    seed: "corp-credit-before-drawn-operation",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (c) => c.id !== agendaDefinition && c.id !== operationDefinition,
        ),
        { id: agendaDefinition, quantity: 1 },
        { id: operationDefinition, quantity: 2 },
      ],
    },
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(cash)
    .withCorpHqSize(0)
    .withCorpCardInHq(agendaDefinition);
  state.corp.clicks = clicks;
  const [agenda] = state.corp.hq;
  const [drawn, spare] = state.corp.rd.filter(
    (id) => state.cardInstances[id]?.definitionId === operationDefinition,
  );
  if (!agenda || !drawn || !spare)
    throw Error("Incomplete controlled draw fixture.");
  state.corp.rd = [drawn, ...state.corp.rd.filter((id) => id !== drawn)];
  state.eventLog = [];
  expect(validateGameState(state).ok).toBe(true);
  return { state, agenda, drawn, spare };
}

function exercise(f: ReturnType<typeof position>, path: Path) {
  const initial = structuredClone(f.state);
  let state = structuredClone(initial);
  const ownOffers = () => nativeInput(state, "corp").legalActions;
  const operation = (a: LegalAction) =>
    a.type === "play_operation" && a.source === f.drawn;
  const agendaInstall = (a: LegalAction) =>
    a.type === "install_card" &&
    a.source === f.agenda &&
    a.payload?.serverId === "new_remote";
  let blocked: "credits" | "clicks" | undefined;
  let beforePay: number | undefined;

  if (path !== "D") {
    const draw = offered(state, "corp", (a) => a.type === "draw_card");
    expect(createCorpTurnForecast(state, true).start(draw.actionId)).toEqual({
      known: false,
      reason: "information_boundary",
    });
    state = apply(state, draw);
    expect(state.corp.hq).toEqual([f.agenda, f.drawn]);
  }
  function earn() {
    const a = offered(state, "corp", credit);
    const forecast = createCorpTurnForecast(state, true);
    expect(forecast.version).toBe(state.stateVersion);
    const expected = forecast.start(a.actionId);
    if (!expected.known) throw Error(expected.reason);
    state = apply(state, a);
    expect([expected.view.own.credits, expected.view.own.clicks]).toEqual([
      state.corp.credits,
      state.corp.clicks,
    ]);
    const fresh = ownOffers().find(operation);
    expect(
      expected.continuations.some(
        (x) => x.type === "play_operation" && x.source === f.drawn,
      ),
    ).toBe(!!fresh);
    if (fresh)
      expect(expected.continuations.some((x) => x.matches(fresh))).toBe(true);
  }
  if (path !== "A") earn();
  if (path === "A" || path === "B") {
    const a = ownOffers().find(operation);
    if (a) {
      beforePay = state.corp.credits;
      const price = a.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
      expect([price, a.payload?.gainCreditsAmount]).toEqual([5, 9]);
      const projected = createCorpTurnForecast(state, true).start(a.actionId);
      if (!projected.known) throw Error(projected.reason);
      state = apply(state, a);
      expect(state.corp.credits).toBe(beforePay + 4);
      expect([projected.view.own.credits, projected.view.own.clicks]).toEqual([
        state.corp.credits,
        state.corp.clicks,
      ]);
      expect(state.corp.archives).toContain(f.drawn);
      expect(state.corp.rd).toContain(f.spare);
      if (path === "A" && state.corp.clicks > 0) earn();
    } else {
      blocked = state.corp.clicks === 0 ? "clicks" : "credits";
      expect(state.corp.hq).toContain(f.drawn);
      if (blocked === "credits") expect(state.corp.credits).toBeLessThan(5);
      else expect(state.corp.credits).toBeGreaterThanOrEqual(5);
    }
  } else {
    const install = offered(state, "corp", agendaInstall);
    const projected = createCorpTurnForecast(state, true).start(
      install.actionId,
    );
    if (!projected.known) throw Error(projected.reason);
    state = apply(state, install);
    expect(projected.view.own.credits).toBe(state.corp.credits);
    expect(
      projected.view.servers
        .find((s) => s.id === "r1")
        ?.root.some((c) => c.instanceId === f.agenda),
    ).toBe(true);
  }

  const clicks = state.corp.clicks;
  const stillInstallable = ownOffers().some(agendaInstall);
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "end_turn"),
  );
  const view = nativeInput(state, "corp").playerView;
  const replay = replayEvents(initial, state.eventLog);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  expect(state.activeSide).toBe("runner");
  return {
    cash: state.corp.credits,
    clicks,
    beforePay,
    blocked,
    stillInstallable,
    hq: state.corp.hq,
    archive: state.corp.archives,
    agendaWhere: state.corp.hq.includes(f.agenda)
      ? "hq"
      : state.corp.servers.find((s) => s.root.includes(f.agenda))?.id,
    progress: state.cardInstances[f.agenda]?.advancementCounters ?? 0,
    runner: [
      view.activeSide,
      view.timingPoint,
      view.opponent.clicks,
      view.opponent.credits,
    ],
  };
}

it.each([3, 4, 5])("compares the four native orders at %s credits", (cash) => {
  const f = position(cash, 3);
  const a = exercise(f, "A"),
    b = exercise(f, "B"),
    c = exercise(f, "C"),
    d = exercise(f, "D");
  expect(a).toMatchObject(
    cash === 5
      ? {
          cash: 10,
          clicks: 0,
          beforePay: 5,
          stillInstallable: false,
          hq: [f.agenda],
        }
      : {
          cash,
          clicks: 2,
          blocked: "credits",
          stillInstallable: true,
          hq: [f.agenda, f.drawn],
        },
  );
  expect(b).toMatchObject(
    cash === 3
      ? {
          cash: 4,
          clicks: 1,
          blocked: "credits",
          stillInstallable: true,
          hq: [f.agenda, f.drawn],
        }
      : {
          cash: cash + 5,
          clicks: 0,
          beforePay: cash + 1,
          stillInstallable: false,
          hq: [f.agenda],
        },
  );
  expect(c).toMatchObject({
    cash: cash + 1,
    clicks: 0,
    agendaWhere: "r1",
    hq: [f.drawn],
    progress: 0,
  });
  expect(d).toMatchObject({
    cash: cash + 1,
    clicks: 1,
    agendaWhere: "r1",
    hq: [],
    progress: 0,
  });
  if (cash === 5) {
    const { beforePay: _priceA, ...visibleA } = a;
    const { beforePay: _priceB, ...visibleB } = b;
    expect(visibleA).toEqual(visibleB);
  }
});

it("has the money but not the action at four credits and two clicks", () => {
  const f = position(4, 2);
  expect(exercise(f, "B")).toMatchObject({
    cash: 5,
    blocked: "clicks",
    clicks: 0,
    stillInstallable: false,
    agendaWhere: "hq",
    hq: [f.agenda, f.drawn],
  });
  expect(exercise(f, "D")).toMatchObject({
    cash: 5,
    clicks: 0,
    agendaWhere: "r1",
    hq: [],
  });
});
