import assert from "node:assert/strict";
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
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "@netgrid/shared";
import { RealEngineFixtureBuilder } from "../../evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../runtime/ai-decision-input";

const wall = 449,
  agenda = 415,
  corporateGuardTemps = 104;
export const remoteStop = 473;
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [
    { id: wall, quantity: 28 },
    { id: agenda, quantity: 3 },
    { id: 432, quantity: 2 },
    { id: 405, quantity: 2 },
    { id: 493, quantity: 1 },
    { id: remoteStop, quantity: 1 },
  ],
};
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [{ id: 233, quantity: 30 }],
};
export function step(
  s: GameState,
  side: Side,
  type: LegalAction["type"],
  source?: string,
  site?: string,
) {
  const a = getLegalActions(s, side).filter(
    (a) =>
      a.type === type &&
      (source === undefined || a.source === source) &&
      (site === undefined || a.payload?.serverId === site),
  );
  assert.equal(
    a.length,
    1,
    JSON.stringify([
      type,
      s.timingPoint,
      getLegalActions(s, side).map((a) => a.type),
    ]),
  );
  return apply(s, a[0]!);
}
export function apply(s: GameState, a: LegalAction) {
  assert.equal(a.expiresAtStateVersion, s.stateVersion);
  const r = applyAction(s, {
    matchId: s.matchId,
    side: a.side,
    actionId: a.actionId,
    clientKnownStateVersion: a.expiresAtStateVersion,
  });
  if (!r.ok) throw Error(r.error.code);
  assert(validateGameState(r.state).ok);
  assert.equal(r.stateHash, hashState(r.state));
  return r.state;
}

export type Setup = {
  cash: number;
  hq?: 0 | 1 | 4;
  opening?: boolean;
  fresh?: boolean;
  runnerNearWin?: boolean;
  debt?: number;
  playTemps?: true;
  site?: "hq" | "r1";
};
export function setup(x: Setup) {
  const deck = x.playTemps
    ? {
        ...corpDeck,
        cards: [...corpDeck.cards, { id: corporateGuardTemps, quantity: 1 }],
      }
    : corpDeck;
  let s = createGameAfterSetup({
    seed: "ice-pay-or-access-1",
    corpDeck: deck,
    runnerDeck,
  });
  s = step(s, "corp", "mandatory_draw");
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", agenda, x.fresh ? 0 : 1)
    .withCorpIceOnServer(x.site ?? "hq", wall)
    .withCorpCredits(x.cash + (x.playTemps ? 2 : 0))
    .withRunnerCredits(0)
    .withRunnerGripSize(0);
  if (x.site !== "r1")
    RealEngineFixtureBuilder.forState(s).withRezzedCorpIceOnServer(
      "r1",
      remoteStop,
    );
  // Move a second copy, never the copy under development.
  const bound = s.corp.servers.find((site) => site.id === "r1")!.root[0]!;
  function take(definition: number) {
    const i = s.corp.rd.findIndex(
      (id) => s.cardInstances[id]!.definitionId === definition,
    );
    assert(i >= 0);
    return s.corp.rd.splice(i, 1)[0]!;
  }
  const hand = take(x.hq === 4 ? 432 : x.hq === 1 ? agenda : 493);
  s.corp.hq.push(hand);
  s.cardInstances[hand]!.zone = { side: "corp", zone: "hq" };
  for (const side of ["corp", "runner"] as const) {
    if (
      (side === "runner" && !x.runnerNearWin) ||
      (side === "corp" && x.opening)
    )
      continue;
    for (const definition of [432, 405]) {
      const id = take(definition);
      s[side].scoreArea.push(id);
      Object.assign(s.cardInstances[id]!, {
        controller: side,
        zone: { side, zone: "scoreArea" },
        faceup: true,
        rezzed: true,
      });
    }
  }
  if (x.playTemps) {
    assert.equal(x.debt, undefined);
    const operation = take(corporateGuardTemps);
    s.corp.hq.push(operation);
    s.cardInstances[operation]!.zone = { side: "corp", zone: "hq" };
    const play = getLegalActions(s, "corp").find(
      (action) =>
        action.type === "play_operation" &&
        action.payload?.cardId === operation &&
        action.payload?.xValue === 1,
    );
    assert(play);
    const before = s;
    s = apply(s, play);
    checkReplay(before, s);
    assert.equal(s.corp.credits, x.cash);
    assert.equal(s.actionEconomy?.corpCreditForfeitDebt?.remaining, 1);
  }
  if (x.debt)
    s.actionEconomy = {
      ...s.actionEconomy,
      corpCreditForfeitDebt: { remaining: x.debt },
    };
  assert.deepEqual(validateGameState(s).errors, []);
  assert.equal(getPlayerView(s, "corp").own.agendaPoints, x.opening ? 0 : 6);
  s = step(s, "corp", "end_turn");
  while (s.runner.clicks > 1) s = step(s, "runner", "gain_credit");
  s = step(s, "runner", "start_run", undefined, x.site ?? "hq");
  assert.equal(s.runner.clicks, 0);
  return { s, bound, deck };
}
export function inputFor(s: GameState, deck = corpDeck) {
  return buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side: "corp",
      cards: deck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}

export function checkReplay(initial: GameState, s: GameState) {
  const replay = replayEvents(
    initial,
    s.eventLog.slice(initial.eventLog.length),
  );
  assert(replay.ok);
  assert.equal(replay.actualFinalStateHash, hashState(s));
}
