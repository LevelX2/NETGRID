import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "@netgrid/engine";
import {
  ORIGINALSET_DEFAULT_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";

const wall = 444;
const leasing = 1227;
const agendaDefinition = 401;

function offers(
  s: GameState,
  type: LegalAction["type"],
  source?: string,
  fort?: string,
  side: Side = "corp",
) {
  return getLegalActions(s, side).filter(
    (a) =>
      a.type === type &&
      (source === undefined || a.source === source) &&
      (fort === undefined || a.payload?.serverId === fort),
  );
}

function play(
  s: GameState,
  type: LegalAction["type"],
  source?: string,
  fort?: string,
  side: Side = "corp",
) {
  const available = offers(s, type, source, fort, side);
  expect(available, `${side} ${type} at ${s.timingPoint}`).toHaveLength(1);
  const a = available[0]!;
  expect(a.expiresAtStateVersion).toBe(s.stateVersion);
  const result = applyAction(s, {
    matchId: s.matchId,
    side,
    actionId: a.actionId,
    clientKnownStateVersion: s.stateVersion,
  });
  if (!result.ok) throw Error(result.error.message);
  expect(result.state.stateVersion).toBe(s.stateVersion + 1);
  expect(validateGameState(result.state).errors).toEqual([]);
  expect(result.state.eventLog.at(-1)?.stateHashAfter).toBe(
    hashState(result.state),
  );
  return result.state;
}

function replay(start: GameState, end: GameState) {
  const result = replayEvents(
    start,
    end.eventLog.filter((e) => e.stateVersionAfter > start.stateVersion),
  );
  expect(result.errors).toEqual([]);
  expect(result.ok).toBe(true);
  expect(result.actualFinalStateHash).toBe(hashState(end));
}

function position() {
  const { corp, runner } = ORIGINALSET_DEFAULT_DECKS;
  const ids = [wall, leasing, agendaDefinition, 449, 491, 473];
  const s = play(
    createGameAfterSetup({
      seed: "corp-fort-income-known",
      corpDeck: {
        ...corp,
        cards: [
          ...corp.cards.filter(({ id }) => !ids.includes(id)),
          ...ids.map((id) => ({ id, quantity: 1 })),
        ],
      },
      runnerDeck: runner,
    }),
    "mandatory_draw",
  );
  s.corp.clicks = 2;
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(wall)
    .withCorpCardInHq(leasing)
    .withCorpCardInHq(agendaDefinition)
    .withRezzedCorpIceOnServer("hq", 449)
    .withRezzedCorpIceOnServer("rd", 491)
    .withRezzedCorpIceOnServer("archives", 473)
    .withCorpCredits(7)
    .withRunnerCredits(0);
  expect(validateGameState(s).errors).toEqual([]);
  const [ice, asset, agenda] = s.corp.hq as [string, string, string];
  const start = play(s, "install_card", ice, "new_remote");
  expect(start.corp).toMatchObject({ credits: 7, clicks: 1 });
  expect(
    start.corp.servers
      .filter(({ id }) => id.startsWith("r"))
      .map(({ id }) => id),
  ).toEqual(["rd", "r1"]);
  expect(start.corp.servers.find(({ id }) => id === "r1")).toMatchObject({
    root: [],
    ice: [ice],
  });
  expect(
    getPlayerView(start, "corp").own.gripOrHq.map(
      ({ definitionId }) => definitionId,
    ),
  ).toEqual([leasing, agendaDefinition]);
  return { start, ice, asset, agenda };
}

function nextCorp(s: GameState) {
  return play(
    play(play(s, "end_turn"), "end_turn", undefined, undefined, "runner"),
    "mandatory_draw",
  );
}

function finance(s: GameState, asset: string) {
  const installed = play(s, "install_card", asset, "r1");
  expect(installed.corp).toMatchObject({
    clicks: s.corp.clicks - 1,
    credits: s.corp.credits,
  });
  const activated = play(installed, "rez_card", asset);
  expect(activated.corp.credits).toBe(s.corp.credits - 3);
  expect(activated.cardInstances[asset]?.counters?.bit).toBe(9);
  return activated;
}

function establishAgenda(s: GameState, agenda: string) {
  const placed = play(s, "install_card", agenda, "r1");
  expect(placed.corp).toMatchObject({
    credits: s.corp.credits,
    clicks: s.corp.clicks - 1,
  });
  expect(placed.corp.servers.find(({ id }) => id === "r1")?.root).toEqual([
    agenda,
  ]);
  return placed;
}

function proveReserve(s: GameState, ice: string) {
  const run = play(play(s, "end_turn"), "start_run", undefined, "r1", "runner");
  const rez = play(run, "rez_ice", ice);
  expect(rez.corp.credits).toBe(s.corp.credits - 4);
  const stopped = play(rez, "continue_run", undefined, undefined, "runner");
  expect(stopped.run).toBeUndefined();
  replay(s, stopped);
}

it("pays early, but a timely agenda can replace the source at the cost of the remainder", () => {
  const { start, ice, asset, agenda } = position();
  const early = finance(start, asset);
  const money = play(start, "gain_credit");
  expect([early.corp.credits, money.corp.credits]).toEqual([4, 8]);
  proveReserve(early, ice);
  const paid = nextCorp(early);
  const vacant = nextCorp(money);
  expect([paid.corp.credits, vacant.corp.credits]).toEqual([7, 8]);
  expect(paid.cardInstances[asset]?.counters?.bit).toBe(6);
  for (const [current, balance] of [
    [paid, 7],
    [vacant, 8],
  ] as const) {
    const placed = establishAgenda(current, agenda);
    expect(placed.corp).toMatchObject({ credits: balance, clicks: 2 });
    expect(placed.turnSerial).toBe(start.turnSerial! + 2);
    proveReserve(placed, ice);
    const later = nextCorp(nextCorp(placed));
    expect(later.corp.credits).toBe(balance);
    if (current === paid)
      expect(placed.cardInstances[asset]?.zone.zone).toBe("archives");
    replay(start, later);
  }
  // With the Agenda deferred, the remaining 6 credits are real payouts.
  const second = nextCorp(paid);
  const third = nextCorp(second);
  expect([second.corp.credits, third.corp.credits]).toEqual([10, 13]);
  expect(third.cardInstances[asset]?.zone.zone).toBe("archives");
  replay(start, establishAgenda(third, agenda));
});

it("checks delayed payment and a placement replaced before it ever pays", () => {
  const { start, asset, agenda, ice } = position();
  const late = finance(nextCorp(play(start, "gain_credit")), asset);
  expect(late.corp.credits).toBe(5);
  proveReserve(late, ice);
  const lateFirst = nextCorp(late);
  expect(lateFirst.corp.credits).toBe(8);
  expect(lateFirst.cardInstances[asset]?.counters?.bit).toBe(6);
  const afterPayment = establishAgenda(lateFirst, agenda);
  expect(afterPayment.turnSerial).toBe(start.turnSerial! + 4);
  replay(start, afterPayment);
  const immediate = establishAgenda(late, agenda);
  expect(immediate.turnSerial).toBe(start.turnSerial! + 2);
  expect(immediate.corp).toMatchObject({ credits: 5, clicks: 1 });
  expect(immediate.cardInstances[asset]?.zone.zone).toBe("archives");
  const noPayout = nextCorp(immediate);
  expect(noPayout.corp.credits).toBe(5);
  proveReserve(immediate, ice);
  replay(start, noPayout);
});
