import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyAction,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  replayEvents,
  validateGameState,
} from "../../packages/engine/src/index.ts";
import {
  DEMO_DECKS,
  type GameState,
  type LegalAction,
  type Side,
} from "../../packages/shared/src/index.ts";
import { RealEngineFixtureBuilder } from "../../packages/ai/src/evaluation/real-engine-fixture-builder";
import { buildAiDecisionInput } from "../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../packages/ai/src/ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../../packages/ai/src/runtime/match-runtime-memory";
import { simulationEngineRuntimeOptions } from "../../packages/ai/src/simulation/engine-selection";
import { inspectIceOffer } from "./corp-linear-rez.mts";

const wall = 449,
  agenda = 415,
  remoteStop = 473;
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
function step(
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
function apply(s: GameState, a: LegalAction) {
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

type Setup = {
  cash: number;
  hq?: 0 | 1 | 4;
  opening?: boolean;
  fresh?: boolean;
  runnerNearWin?: boolean;
  debt?: number;
  site?: "hq" | "r1";
};
function setup(x: Setup) {
  let s = createGameAfterSetup({
    seed: "ice-pay-or-access-1",
    corpDeck,
    runnerDeck,
  });
  s = step(s, "corp", "mandatory_draw");
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", agenda, x.fresh ? 0 : 1)
    .withCorpIceOnServer(x.site ?? "hq", wall)
    .withCorpCredits(x.cash)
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
  return { s, bound };
}
function inputFor(s: GameState) {
  return buildAiDecisionInput(s, "corp", {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: corpDeck.id,
      side: "corp",
      cards: corpDeck.cards.map((c) => ({
        cardId: c.id,
        quantity: c.quantity,
      })),
    },
  });
}

function checkReplay(initial: GameState, s: GameState) {
  const replay = replayEvents(
    initial,
    s.eventLog.slice(initial.eventLog.length),
  );
  assert(replay.ok);
  assert.equal(replay.actualFinalStateHash, hashState(s));
}
function choose(s: GameState, defense = false) {
  const input = inputFor(s);
  const ai = chooseAiAction(input, simulationEngineRuntimeOptions(s));
  assert(!ai.timeoutUsed && !ai.fallbackUsed);
  const action = input.legalActions.find((a) => a.actionId === ai.actionId);
  assert(action);
  if (defense)
    assert.equal(
      ai.decisionDebug?.planFirstDecision?.selectedPlan?.moduleId,
      "corp.defend_servers",
    );
  return action;
}

// Start from the same post-draw state, without carrying a resident plan from
// the opposite branch. No commands from this extra probe enter the paired runs.
function freeCloseout(start: GameState, bound: string) {
  let s = start;
  try {
    for (let i = 0; i < 5 && !s.winner && s.activeSide === "corp"; i++) {
      const a = choose(s);
      assert(
        [
          "advance_card",
          "gain_credit",
          "score_agenda",
          "end_turn",
          "draw_card",
        ].includes(a.type),
      );
      s = apply(s, a);
    }
    assert(s.winner || s.activeSide === "runner");
    checkReplay(start, s);
    return s.corp.scoreArea.includes(bound);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
}

// Fixed basic-credit and advancement policy. Score only the bound instance.
function develop(start: GameState, id: string) {
  let s = start;
  for (let i = 0; i < 5 && !s.winner && !s.corp.scoreArea.includes(id); i++) {
    const legal = getLegalActions(s, "corp");
    const action =
      legal.find((a) => a.type === "score_agenda" && a.source === id) ??
      legal.find((a) => a.type === "advance_card" && a.source === id) ??
      legal.find((a) => a.type === "gain_credit");
    if (!action) {
      assert.equal(s.corp.clicks, 0);
      break;
    }
    s = apply(s, action);
  }
  return s;
}

function track(
  initial: GameState,
  bound: string,
  first: "rez_ice" | "decline_rez",
  checkFree: boolean,
) {
  let s = step(initial, "corp", first);
  const spent = initial.corp.credits - s.corp.credits;
  let accesses = 0;
  for (let i = 0; i < 10 && s.run && !s.winner; i++) {
    const choices = getLegalActions(s, "runner");
    const next =
      choices.find((a) => a.type === "steal_agenda") ??
      choices.find((a) => a.type === "access_card") ??
      choices.find((a) => a.type === "continue_run");
    assert(next);
    if (next.type === "access_card") accesses++;
    s = apply(s, next);
  }
  assert(!s.run || s.winner);
  assert.equal(spent, Number(first === "rez_ice"));
  assert.equal(accesses, Number(first === "decline_rez"));
  const stolen = s.runner.scoreArea.includes(bound);
  let free: boolean | undefined;
  if (!s.winner && !stolen) {
    s = step(s, "runner", "end_turn");
    s = step(s, "corp", "mandatory_draw");
    if (checkFree) free = freeCloseout(s, bound);
    s = develop(s, bound);
  }
  const next = s.corp.scoreArea.includes(bound);
  if (free !== undefined) assert.equal(free, next);
  if (
    !next &&
    !stolen &&
    !s.winner &&
    s.corp.servers
      .find((a) => a.id === "r1")
      ?.ice.some(
        (id) =>
          s.cardInstances[id]!.rezzed &&
          s.cardInstances[id]!.definitionId === remoteStop,
      )
  ) {
    // Controlled follow-up: the same active ICE has to stop an actual run.
    s = step(s, "corp", "end_turn");
    s = step(s, "runner", "start_run", undefined, "r1");
    for (let i = 0; i < 8 && s.run; i++) s = step(s, "runner", "continue_run");
    assert(
      !s.run && s.corp.servers.find((a) => a.id === "r1")!.root.includes(bound),
    );
    s = step(s, "runner", "end_turn");
    s = step(s, "corp", "mandatory_draw");
    s = develop(s, bound);
  }
  checkReplay(initial, s);
  return {
    next,
    scored: s.corp.scoreArea.includes(bound),
    cash: s.corp.credits,
    clicks: s.corp.clicks,
    corpPoints: getPlayerView(s, "corp").own.agendaPoints,
    stolen,
    runnerPoints: getPlayerView(s, "runner").own.agendaPoints,
    winner: s.winner,
  };
}
function pair(x: Setup) {
  const { s, bound } = setup(x),
    origin = hashState(s);
  const facts = inspectIceOffer(inputFor(s));
  assert(facts?.status === "compared");
  assert.equal(facts.agendas.length, 1);
  assert.equal(facts.accessBefore?.numerator, 1);
  assert.equal(facts.accessAfter?.numerator, 0);
  assert.equal(facts.price, 1);
  const project = facts.agendas[0]!;
  const ai = (() => {
    try {
      return choose(s, true).type;
    } finally {
      releaseAiMatchRuntime(s.matchId);
    }
  })();
  assert.equal(hashState(s), origin);
  const checkFree =
    !x.opening && !x.runnerNearWin && !x.fresh && x.site !== "r1";
  const rez = track(s, bound, "rez_ice", checkFree);
  assert.equal(hashState(s), origin);
  const pass = track(s, bound, "decline_rez", checkFree);
  assert.equal(hashState(s), origin);
  if (!x.runnerNearWin && x.site !== "r1") {
    for (const [branch, budget] of [
      [rez, project.rez],
      [pass, project.pass],
    ] as const) {
      assert.equal(branch.next, budget.window === "next");
      assert.equal(branch.scored, true);
    }
    assert.equal(facts.exposure?.expectedPoints, x.hq ?? 0);
    assert.equal(facts.exposure?.maximumPoints, x.hq ?? 0);
    assert.equal(pass.corpPoints, x.opening ? 1 : 7);
    assert.equal(rez.corpPoints, pass.corpPoints);
    assert.equal(pass.runnerPoints, x.hq ?? 0);
    assert.equal(rez.runnerPoints, 0);
  }
  // Report the current policy without turning a demonstrated loss into a test requirement.
  console.log(
    JSON.stringify({
      x,
      ai,
      claim: project.claim,
      timing: project.timing,
      rez,
      pass,
    }),
  );
  return { facts, project, ai, rez, pass };
}

for (const cash of [1, 2, 3, 4])
  test(
    "three missing counters and " +
      cash +
      " credits: distinguish a real turn from an unattainable reserve",
    () => {
      const { project, pass, rez } = pair({
        cash,
        fresh: true,
        opening: true,
        hq: 4,
      });
      assert.equal(project.claim, 3);
      assert.equal(project.timing, cash === 3 ? "lose_next" : "same");
      assert.equal(pass.next, cash >= 3);
      assert.equal(rez.next, cash >= 4);
      if (cash < 3) {
        assert.equal(pass.cash, rez.cash);
        assert.equal(pass.clicks, rez.clicks + 1);
      }
    },
  );

for (const hq of [0, 1, 4] as const)
  for (const cash of [1, 2])
    test(
      "last HQ run before winning, " +
        hq +
        " exposed points and " +
        cash +
        " credits",
      () => {
        const { project, ai, pass, rez } = pair({ cash, hq });
        assert.equal(project.wins, true);
        assert.equal(project.timing, cash === 1 ? "lose_next" : "same");
        assert.equal(pass.winner, "corp");
        assert(pass.next);
        assert.equal(rez.next, cash === 2);
        if (cash === 1) assert.equal(ai, "decline_rez");
      },
    );

for (const hq of [1, 4] as const)
  test("ordinary point vs " + hq + " in HQ is not a win", () => {
    const { project, pass, rez } = pair({ cash: 1, opening: true, hq });
    assert.equal(project.wins, false);
    assert.equal(project.timing, "lose_next");
    assert(pass.next && !rez.next && !pass.winner && !rez.winner);
  });

test("one forfeited credit makes the last available action insufficient", () => {
  const { project, pass, rez } = pair({ cash: 2, debt: 1 });
  assert.equal(project.timing, "lose_next");
  assert.equal(project.rez.effort, 4);
  assert.equal(project.pass.effort, 2);
  assert(pass.next && !rez.next);
});

test("does not price a compulsory response or reuse a stale stop", () => {
  const { s } = setup({ cash: 2 });
  const input = inputFor(s);
  const only = input.legalActions.filter((a) => a.type === "rez_ice");
  assert.equal(only.length, 1);
  assert.deepEqual(inspectIceOffer({ ...input, legalActions: only }), {
    status: "open",
    reason: "not_binary",
  });
  const legalActions = input.legalActions.map((a) =>
    a.type === "rez_ice"
      ? { ...a, expiresAtStateVersion: s.stateVersion - 1 }
      : a,
  );
  assert.deepEqual(inspectIceOffer({ ...input, legalActions }), {
    status: "open",
    reason: "binding",
  });
});

test("the Runner can win before the next Corp turn", () => {
  const { facts, ai, rez, pass } = pair({
    cash: 1,
    hq: 1,
    runnerNearWin: true,
  });
  assert(facts.terminalExposure);
  assert.equal(ai, "rez_ice");
  assert.equal(pass.winner, "runner");
  assert(rez.scored);
});

test("a pass on the agenda itself loses the project even though the money would suffice", () => {
  const { project, ai, rez, pass } = pair({ cash: 1, site: "r1" });
  assert(project.exposed);
  assert.equal(ai, "rez_ice");
  assert(pass.stolen && !rez.stolen);
});
