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
const campaignDefinition = 521;
const initialCash = 2;
type Move = "gain" | "payout" | "install";

function position(reserve: 1 | 3 | 4) {
  let state = createGameAfterSetup({
    seed: "corp-visible-funding-payout",
    runnerDeck: DEMO_DECKS.demo_runner_001,
    corpDeck: {
      ...DEMO_DECKS.demo_corp_001,
      cards: [
        ...DEMO_DECKS.demo_corp_001.cards.filter(
          ({ id }) => id !== agendaDefinition && id !== campaignDefinition,
        ),
        { id: agendaDefinition, quantity: 1 },
        { id: campaignDefinition, quantity: 1 },
      ],
    },
  });
  state = apply(
    state,
    offered(state, "corp", (a) => a.type === "mandatory_draw"),
  );
  RealEngineFixtureBuilder.forState(state)
    .withCorpCredits(initialCash)
    .withCorpHqSize(0)
    .withCorpCardInHq(agendaDefinition)
    .withCorpRemoteRoot("r2", campaignDefinition, 0, {
      faceup: true,
      rezzed: true,
    });
  const agenda = state.corp.hq[0];
  const campaign = state.corp.servers.find((s) => s.id === "r2")?.root[0];
  const source = campaign && state.cardInstances[campaign];
  if (!agenda || !campaign || !source)
    throw Error("Incomplete campaign fixture.");
  source.counters = { ...source.counters, bit: reserve };
  state.corp.clicks = 3;
  state.eventLog = [];
  expect(validateGameState(state).ok).toBe(true);
  return { state, agenda, campaign };
}

function exercise(f: ReturnType<typeof position>, moves: Move[]) {
  const initial = structuredClone(f.state);
  let state = structuredClone(initial);
  const snapshot = () => ({
    cash: state.corp.credits,
    clicks: state.corp.clicks,
    reserve: state.cardInstances[f.campaign]?.counters?.bit ?? 0,
    source: state.corp.archives.includes(f.campaign)
      ? "archives"
      : state.corp.servers.find((server) => server.root.includes(f.campaign))
          ?.id,
    agenda: state.corp.hq.includes(f.agenda)
      ? "hq"
      : state.corp.servers.find((server) => server.root.includes(f.agenda))?.id,
  });
  const targets: Move[] = ["gain", "payout", "install"];
  const matches = (a: LegalAction, m: Move) =>
    m === "gain"
      ? credit(a)
      : m === "payout"
        ? a.type === "activated_card_ability" && a.source === f.campaign
        : a.type === "install_card" &&
          a.source === f.agenda &&
          a.payload?.serverId === "new_remote";
  const find = (m: Move) =>
    nativeInput(state, "corp").legalActions.find((a) => matches(a, m));
  const trace = [];
  let previous:
    | Extract<
        ReturnType<ReturnType<typeof createCorpTurnForecast>["start"]>,
        { known: true }
      >
    | undefined;
  for (const move of moves) {
    const forecast = createCorpTurnForecast(state, true);
    expect(forecast.version).toBe(state.stateVersion);
    const before = snapshot();
    const action = find(move);
    if (!action) {
      expect(move).toBe("payout");
      expect(before).toMatchObject({ source: "archives", reserve: 0 });
      expect(
        previous?.continuations.some(
          (x) => x.type === "activated_card_ability" && x.source === f.campaign,
        ),
      ).toBe(false);
      trace.push({ move, offered: false, ...before });
      continue;
    }
    const binding = previous?.continuations.find((x) => x.matches(action));
    if (previous) expect(binding, move).toBeDefined();
    const quote = binding?.project() ?? forecast.start(action.actionId);
    if (!quote.known) throw Error(`${move}: ${quote.reason}`);
    const fresh = forecast.start(action.actionId);
    if (!fresh.known) throw Error(fresh.reason);
    expect(quote.view.own).toEqual(fresh.view.own);
    if (move === "payout") expect(quote.activation).toBe("payout");
    state = apply(state, action);
    expect(state.stateVersion).toBe(action.expiresAtStateVersion + 1);
    const after = snapshot();
    expect([quote.view.own.credits, quote.view.own.clicks]).toEqual([
      after.cash,
      after.clicks,
    ]);
    expect(after.clicks).toBe(before.clicks - 1);
    const gross =
      move === "payout" ? Math.min(2, before.reserve) : move === "gain" ? 1 : 0;
    expect(after.cash).toBe(before.cash + gross);
    expect(after.reserve).toBe(
      before.reserve - (move === "payout" ? gross : 0),
    );
    if (move === "payout")
      expect(action.payload?.gainCreditsAmount).toBe(gross);
    expect(after.source).toBe(after.reserve === 0 ? "archives" : "r2");
    const visibleSource = quote.view.servers
      .find((server) => server.id === "r2")
      ?.root.find((card) => card.instanceId === f.campaign);
    if (after.source === "r2")
      expect(visibleSource?.counters?.bit).toBe(after.reserve);
    else expect(visibleSource).toBeUndefined();
    if (move === "install") {
      expect(after.agenda).toMatch(/^r\d+$/);
      expect(
        quote.view.servers
          .find((server) => server.id === after.agenda)
          ?.root.some((card) => card.instanceId === f.agenda),
      ).toBe(true);
    } else expect(after.agenda).toBe(before.agenda);
    for (const target of targets) {
      const current = find(target);
      if (current)
        expect(
          quote.continuations.some((x) => x.matches(current)),
          target,
        ).toBe(true);
      else if (target === "payout")
        expect(
          quote.continuations.some(
            (x) =>
              x.type === "activated_card_ability" && x.source === f.campaign,
          ),
        ).toBe(false);
    }
    previous = quote;
    trace.push({ move, offered: true, ...after });
  }
  const replay = replayEvents(initial, state.eventLog);
  expect(replay.ok).toBe(true);
  expect(replay.actualFinalStateHash).toBe(hashState(state));
  return { trace, ...snapshot() };
}

it.each([1, 3, 4] as const)(
  "reconciles legal/current and forecast payouts with %s hosted credits",
  (reserve) => {
    const f = position(reserve);
    const a = exercise(f, ["gain", "gain", "install"]);
    expect(a).toMatchObject({
      cash: initialCash + 2,
      clicks: 0,
      reserve,
      source: "r2",
    });
    const b = exercise(f, ["payout", "gain", "install"]);
    expect(b).toMatchObject({
      cash: initialCash + Math.min(2, reserve) + 1,
      clicks: 0,
      reserve: Math.max(0, reserve - 2),
      source: reserve === 1 ? "archives" : "r2",
    });
    const c = exercise(f, ["payout", "payout", "install"]);
    expect(c.trace[1]).toMatchObject({
      offered: reserve > 1,
      cash: initialCash + reserve,
      clicks: reserve === 1 ? 2 : 1,
      reserve: 0,
      source: "archives",
      agenda: "hq",
    });
    expect(c).toMatchObject({
      cash: initialCash + reserve,
      clicks: reserve === 1 ? 1 : 0,
      reserve: 0,
      source: "archives",
    });
  },
);
