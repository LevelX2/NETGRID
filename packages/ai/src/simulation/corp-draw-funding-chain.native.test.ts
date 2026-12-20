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

const agendaDefinition = 588;
const expertsDefinition = 502;
const receivableDefinition = 493;
type Move = "gain" | "first" | "second" | "receivable" | "install";

function position(cash: number, clicks: number, copies = 1) {
  const given = [
    { id: agendaDefinition, quantity: 1 },
    { id: expertsDefinition, quantity: copies },
    { id: receivableDefinition, quantity: 1 },
  ];
  let state = createGameAfterSetup({
    seed: "corp-visible-funding-chain",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          (entry) => !given.some((card) => card.id === entry.id),
        ),
        ...given,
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
    .withCorpCardInHq(agendaDefinition)
    .withCorpCardInHq(expertsDefinition)
    .withCorpCardInHq(receivableDefinition);
  const [agenda, first, receivable] = state.corp.hq;
  const second = state.corp.rd.find(
    (id) => state.cardInstances[id]?.definitionId === expertsDefinition,
  );
  if (copies === 2 && second) {
    const card = state.cardInstances[second];
    if (!card) throw Error("Missing second copy.");
    state.corp.rd = state.corp.rd.filter((id) => id !== second);
    state.corp.hq.push(second);
    state.cardInstances[second] = {
      ...card,
      zone: { side: "corp", zone: "hq" },
    };
  }
  if (!agenda || !first || !receivable || (copies === 2 && !second))
    throw Error("Incomplete HQ fixture.");
  state.corp.clicks = clicks;
  state.eventLog = [];
  expect(validateGameState(state).ok).toBe(true);
  return { state, agenda, first, second, receivable };
}

function exercise(f: ReturnType<typeof position>, moves: Move[]) {
  const initial = structuredClone(f.state);
  let state = structuredClone(initial);
  const snapshot = () => ({
    cash: state.corp.credits,
    clicks: state.corp.clicks,
    hq: [...state.corp.hq],
    archives: [...state.corp.archives],
    location: state.corp.hq.includes(f.agenda)
      ? "hq"
      : state.corp.servers.find((s) => s.root.includes(f.agenda))?.id,
  });
  const targets: Move[] = ["gain", "first", "second", "receivable", "install"];
  const matches = (action: LegalAction, move: Move): boolean =>
    move === "gain"
      ? credit(action)
      : move === "install"
        ? action.type === "install_card" &&
          action.source === f.agenda &&
          action.payload?.serverId === "new_remote"
        : action.type === "play_operation" && action.source === f[move];
  const find = (move: Move) =>
    nativeInput(state, "corp").legalActions.find((a) => matches(a, move));
  const trace = [];
  expect(find("receivable")).toBeUndefined();
  let projectedOptions:
    | Extract<
        ReturnType<ReturnType<typeof createCorpTurnForecast>["start"]>,
        { known: true }
      >["continuations"]
    | undefined;
  for (const move of moves) {
    const forecast = createCorpTurnForecast(state, true);
    expect(forecast.version).toBe(state.stateVersion);
    const action = find(move);
    if (!action) {
      trace.push({ move, blocked: true, ...snapshot() });
      continue;
    }
    const before = snapshot();
    const quote = projectedOptions?.find((option) => option.matches(action));
    if (projectedOptions) expect(quote, move).toBeDefined();
    const prediction = quote?.project() ?? forecast.start(action.actionId);
    projectedOptions = undefined;
    if (!prediction.known) throw Error(`${move}: ${prediction.reason}`);
    const freshPrediction = forecast.start(action.actionId);
    expect(freshPrediction.known).toBe(true);
    if (freshPrediction.known)
      expect(freshPrediction.view.own).toEqual(prediction.view.own);
    const cost = action.costs.reduce((sum, c) => sum + (c.credits ?? 0), 0);
    const gross = action.payload?.gainCreditsAmount;
    state = apply(state, action);
    const after = snapshot();
    expect(state.stateVersion).toBe(action.expiresAtStateVersion + 1);
    expect([prediction.view.own.credits, prediction.view.own.clicks]).toEqual([
      after.cash,
      after.clicks,
    ]);
    expect(after.clicks).toBe(before.clicks - 1);
    if (move === "install") {
      expect(after.hq).toEqual(before.hq.filter((id) => id !== f.agenda));
      expect(after.archives).toEqual(before.archives);
      expect(after.location).toBe("r1");
      expect(
        prediction.view.servers
          .find((server) => server.id === "r1")
          ?.root.some((card) => card.instanceId === f.agenda),
      ).toBe(true);
    } else if (move === "gain") {
      expect(after.cash).toBe(before.cash + 1);
      expect(after.hq).toEqual(before.hq);
      expect(after.archives).toEqual(before.archives);
    } else {
      if (typeof gross !== "number") throw Error("Missing credit payout.");
      expect(after.cash).toBe(before.cash + gross - cost);
      expect(after.hq).toEqual(before.hq.filter((id) => id !== f[move]));
      expect(after.archives).toEqual([...before.archives, f[move]]);
    }
    const available = targets.filter((m) => find(m));
    projectedOptions = prediction.continuations;
    for (const target of targets) {
      if (target === "second" && !f.second) continue;
      const fresh = find(target);
      // Continuations are quotes, not reusable action IDs; bind only to fresh offers.
      const quote = prediction.continuations.filter((x) =>
        target === "gain"
          ? x.type === "gain_credit" && x.source === "basic_action"
          : target === "install"
            ? x.type === "install_card" && x.source === f.agenda
            : x.type === "play_operation" && x.source === f[target],
      );
      if (fresh)
        expect(
          quote.some((x) => x.matches(fresh)),
          target,
        ).toBe(true);
      else if (target !== "install") expect(quote, target).toEqual([]);
    }
    trace.push({ move, cost, gross, ...after, available });
  }
  const replay = replayEvents(initial, state.eventLog);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  return { trace, ...snapshot() };
}

it("compares visible funding orders and installs from two credits and three clicks", () => {
  const f = position(2, 3);
  const a = exercise(f, ["gain", "gain", "install"]);
  expect(a).toMatchObject({
    cash: 4,
    clicks: 0,
    location: "r1",
    hq: [f.first, f.receivable],
    archives: [],
  });
  const b = exercise(f, ["gain", "first", "install"]);
  const reversed = exercise(f, ["first", "gain", "install"]);
  expect(b).toMatchObject({
    cash: 6,
    clicks: 0,
    location: "r1",
    hq: [f.receivable],
    archives: [f.first],
  });
  expect(reversed).toMatchObject({
    cash: b.cash,
    clicks: b.clicks,
    location: b.location,
    hq: b.hq,
    archives: b.archives,
  });
  expect(b.trace[0]).toMatchObject({
    cash: 3,
    available: ["gain", "first", "install"],
  });
  expect(b.trace[1]).toMatchObject({
    cost: 0,
    gross: 3,
    cash: 6,
    available: ["gain", "receivable", "install"],
  });
  const c = exercise(f, ["first", "receivable", "install"]);
  expect(c.trace[0]).toMatchObject({
    cost: 0,
    gross: 3,
    cash: 5,
    available: ["gain", "receivable", "install"],
  });
  expect(c.trace[1]).toMatchObject({ cost: 5, gross: 9, cash: 9, clicks: 1 });
  expect(c).toMatchObject({
    cash: 9,
    clicks: 0,
    location: "r1",
    hq: [],
    archives: [f.first, f.receivable],
  });
});

it("from one credit, three financing clicks preclude installation", () => {
  const f = position(1, 3);
  expect(exercise(f, ["gain", "gain", "install"])).toMatchObject({
    cash: 3,
    clicks: 0,
    location: "r1",
    archives: [],
  });
  for (const moves of [
    ["gain", "first", "install"],
    ["first", "gain", "install"],
  ] satisfies Move[][]) {
    expect(exercise(f, moves)).toMatchObject({
      cash: 5,
      clicks: 0,
      location: "r1",
      hq: [f.receivable],
      archives: [f.first],
    });
  }
  const short = exercise(f, ["first", "receivable", "install"]);
  expect(short.trace[1]).toMatchObject({ blocked: true, cash: 4, clicks: 2 });
  expect(short).toMatchObject({
    cash: 4,
    clicks: 1,
    location: "r1",
    hq: [f.receivable],
    archives: [f.first],
  });
  const allMoney = exercise(f, ["first", "gain", "receivable", "install"]);
  expect(allMoney.trace[3]).toMatchObject({
    blocked: true,
    cash: 9,
    clicks: 0,
  });
  expect(allMoney).toMatchObject({
    cash: 9,
    clicks: 0,
    location: "hq",
    hq: [f.agenda],
    archives: [f.first, f.receivable],
  });
});

it("from two credits and two clicks, the second financing action displaces installation", () => {
  const f = position(2, 2);
  expect(exercise(f, ["gain", "install"])).toMatchObject({
    cash: 3,
    clicks: 0,
    location: "r1",
  });
  expect(exercise(f, ["first", "install"])).toMatchObject({
    cash: 5,
    clicks: 0,
    location: "r1",
  });
  expect(exercise(f, ["gain", "first", "install"])).toMatchObject({
    cash: 6,
    clicks: 0,
    location: "hq",
  });
  const allMoney = exercise(f, ["first", "receivable", "install"]);
  expect(allMoney.trace[2]).toMatchObject({
    blocked: true,
    cash: 9,
    clicks: 0,
  });
  expect(allMoney).toMatchObject({
    cash: 9,
    clicks: 0,
    location: "hq",
    hq: [f.agenda],
  });
});

it("binds two real copies of Efficiency Experts and does not pay twice for the same source", () => {
  const f = position(2, 3, 2);
  const r = exercise(f, ["first", "first", "second", "second", "install"]);
  expect(r.trace[0]).toMatchObject({
    cost: 0,
    gross: 3,
    cash: 5,
    available: ["gain", "second", "receivable", "install"],
  });
  expect(r.trace[1]).toMatchObject({ blocked: true, cash: 5, clicks: 2 });
  expect(r.trace[2]).toMatchObject({
    cost: 0,
    gross: 3,
    cash: 8,
    available: ["gain", "receivable", "install"],
  });
  expect(r.trace[3]).toMatchObject({ blocked: true, cash: 8, clicks: 1 });
  expect(r).toMatchObject({
    cash: 8,
    clicks: 0,
    location: "r1",
    hq: [f.receivable],
    archives: [f.first, f.second],
  });
});
