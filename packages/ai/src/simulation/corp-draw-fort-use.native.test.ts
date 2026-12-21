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
const research = 401;
const leasing = 1227;
const discount = 414;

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

function position(credits = 7) {
  const base = ORIGINALSET_DEFAULT_DECKS.corp;
  const ids = [wall, research, leasing, discount, 449, 473, 491];
  const corpDeck = {
    ...base,
    cards: [
      ...base.cards.filter((card) => !ids.includes(card.id)),
      ...ids.map((id) => ({ id, quantity: 1 })),
    ],
  };
  const s = play(
    createGameAfterSetup({
      seed: "corp-draw-fort-use",
      corpDeck,
      runnerDeck: ORIGINALSET_DEFAULT_DECKS.runner,
    }),
    "mandatory_draw",
  );
  s.corp.clicks = 1;
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpCardInHq(wall)
    .withCorpCardInHq(leasing)
    .withCorpCardInHq(discount)
    .withCorpCardInHq(research)
    .withRezzedCorpIceOnServer("hq", 449)
    .withRezzedCorpIceOnServer("rd", 473)
    .withRezzedCorpIceOnServer("archives", 491)
    .withCorpCredits(credits)
    .withRunnerCredits(0);
  const [ice, asset, scored, agenda] = s.corp.hq.splice(0, 4) as [
    string,
    string,
    string,
    string,
  ];
  s.corp.hq.push(ice, asset);
  s.corp.rd.unshift(agenda);
  s.cardInstances[agenda]!.zone = { side: "corp", zone: "rd" };
  s.corp.scoreArea.push(scored);
  Object.assign(s.cardInstances[scored]!, {
    zone: { side: "corp", zone: "scoreArea" },
    faceup: true,
  });
  expect(validateGameState(s).errors).toEqual([]);
  expect(
    getPlayerView(s, "corp").own.gripOrHq.map((c) => c.definitionId),
  ).toEqual([wall, leasing]);
  expect(offers(s, "score_agenda")).toEqual([]);
  return { s, ice, asset, agenda };
}

// All comparisons use the same prescribed Runner pass, not free Runner AI.
function nextTurn(s: GameState) {
  return play(
    play(play(s, "end_turn"), "end_turn", undefined, undefined, "runner"),
    "mandatory_draw",
  );
}

function installWall(s: GameState, ice: string) {
  const next = play(s, "install_card", ice, "new_remote");
  expect(next.corp.clicks).toBe(s.corp.clicks - 1);
  expect(next.corp.credits).toBe(s.corp.credits);
  expect(next.cardInstances[ice]).toMatchObject({
    rezzed: false,
    zone: { zone: "serverIce", serverId: "r1" },
  });
  expect(next.corp.servers.find((fort) => fort.id === "r1")?.root).toEqual([]);
  return next;
}

function roots(s: GameState) {
  return s.corp.servers.find((fort) => fort.id === "r1")?.root;
}

it("turns the shifted install click into same-turn Research scoring after the draw", () => {
  const { s, agenda, ice } = position();
  let early = nextTurn(installWall(s, ice));
  let late = nextTurn(play(s, "gain_credit"));
  expect(early.corp).toMatchObject({ clicks: 3, credits: 7 });
  expect(late.corp).toMatchObject({ clicks: 3, credits: 8 });
  for (const line of [early, late]) expect(line.corp.hq).toContain(agenda);
  late = installWall(late, ice);
  early = play(early, "install_card", agenda, "r1");
  late = play(late, "install_card", agenda, "r1");
  expect(roots(early)).toEqual([agenda]);
  expect(roots(late)).toEqual([agenda]);
  early = play(play(early, "advance_card", agenda), "advance_card", agenda);
  late = play(late, "advance_card", agenda);
  expect(early.corp).toMatchObject({ clicks: 0, credits: 5 });
  expect(late.corp).toMatchObject({ clicks: 0, credits: 7 });
  expect(offers(late, "score_agenda", agenda)).toEqual([]);
  early = play(early, "score_agenda", agenda);
  const earlyTurn = early.turnSerial;
  expect(roots(early)).toEqual([]);
  late = play(
    play(nextTurn(late), "advance_card", agenda),
    "score_agenda",
    agenda,
  );
  expect(late.turnSerial).toBe(earlyTurn! + 2);
  expect(late.corp).toMatchObject({ clicks: 2, credits: 6 });
  for (const end of [early, late]) {
    expect(end.cardInstances[agenda]?.zone.zone).toBe("scoreArea");
    expect(getPlayerView(end, "corp").own.agendaPoints).toBe(2);
    expect(roots(end)).toEqual([]);
    replay(s, end);
  }
});

it("uses the fort for finite income, never keeps both roots, then reuses it", () => {
  const { s, asset, agenda, ice } = position();
  for (const early of [true, false]) {
    let line = nextTurn(early ? installWall(s, ice) : play(s, "gain_credit"));
    if (!early) line = installWall(line, ice);
    line = play(line, "install_card", asset, "r1");
    expect(line.corp.clicks).toBe(early ? 2 : 1);
    line = play(line, "rez_card", asset);
    expect(line.corp.credits).toBe(early ? 4 : 5);
    expect(roots(line)).toEqual([asset]);
    expect(line.cardInstances[asset]!.counters?.bit).toBe(9);
    const replacement = play(line, "install_card", agenda, "r1");
    expect(roots(replacement)).toEqual([agenda]);
    expect(replacement.cardInstances[asset]!.zone.zone).toBe("archives");
    const noPayout = nextTurn(replacement);
    expect(noPayout.corp.credits).toBe(replacement.corp.credits);
    replay(s, noPayout);
    for (let payout = 1; payout <= 3; payout++) {
      const pool = line.corp.credits;
      line = nextTurn(line);
      expect(line.corp.credits).toBe(pool + 3);
      expect(roots(line)).toEqual(payout < 3 ? [asset] : []);
    }
    expect(line.cardInstances[asset]!.zone.zone).toBe("archives");
    line = play(line, "install_card", agenda, "r1");
    expect(roots(line)).toEqual([agenda]);
    expect(line.cardInstances[ice]!.zone).toMatchObject({
      zone: "serverIce",
      serverId: "r1",
    });
    replay(s, line);
  }
});

it.each([3, 7])(
  "checks actual rez affordability, with %i funded credits",
  (credits) => {
    const { s, ice } = position(credits);
    const runner = play(installWall(s, ice), "end_turn");
    const approached = play(runner, "start_run", undefined, "r1", "runner");
    if (credits < 4) {
      expect(offers(approached, "rez_ice", ice)).toEqual([]);
      replay(s, approached);
    } else {
      const rezzed = play(approached, "rez_ice", ice);
      expect(rezzed.corp.credits).toBe(3);
      expect(rezzed.cardInstances[ice]?.rezzed).toBe(true);
      replay(s, rezzed);
    }
  },
);
