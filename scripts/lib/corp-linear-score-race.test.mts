// Private paired experiment. The observed policy never gets the other branch.
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  applyAction,
  CARD_DEFINITIONS_BY_ID,
  createGameAfterSetup,
  getLegalActions,
  getPlayerView,
  hashState,
  validateGameState,
} from "../../packages/engine/src/index.ts";
import {
  DEMO_DECKS,
  type GameState,
  type Side,
} from "../../packages/shared/src/index.ts";
import { RealEngineFixtureBuilder } from "../../packages/ai/src/evaluation/real-engine-fixture-builder";
import {
  apply,
  checkReplay,
  step,
} from "../../packages/ai/src/corp/defense/score-rez-timing.test-support";
import {
  buildAiDecisionInput,
  selectAiDecisionSideForState,
} from "../../packages/ai/src/runtime/ai-decision-input";
import { chooseAiAction } from "../../packages/ai/src/ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../../packages/ai/src/runtime/match-runtime-memory";
import {
  applySimulationEngineSelection,
  simulationEngineRuntimeOptions,
} from "../../packages/ai/src/simulation/engine-selection";
import { inspectIceOffer } from "./corp-linear-rez.mts";
import {
  CorpScoreContinuation,
  type CorpScoreTrial,
} from "../../packages/ai/src/simulation/corp-score-continuation";

const takeover = 415,
  marine = 418,
  tycho = 432,
  war = 408,
  wall = 449,
  quandary = 473,
  dwarf = 233;
const corpDeck = {
  ...DEMO_DECKS.demo_corp_001,
  cards: [wall, quandary, takeover, marine, tycho, war, 405].map((id) => ({
    id,
    quantity: id === wall ? 28 : 3,
  })),
};
const runnerDeck = {
  ...DEMO_DECKS.demo_runner_001,
  cards: [{ id: dwarf, quantity: 30 }],
};

type Scenario = {
  hq: typeof takeover | typeof war | typeof tycho;
  project: typeof takeover | typeof marine;
  openToBreaker?: true;
  noBreaker?: true;
  protectedRd?: true;
  corp?: 4 | 5 | 6;
  runner?: 3 | 4 | 5 | 6;
  second?: true;
  breakSecond?: true;
  debt?: 2 | 3;
};

function start(x: Scenario) {
  let s = createGameAfterSetup({
    seed: "hq-score-race-01",
    corpDeck,
    runnerDeck,
  });
  s = step(s, "corp", "mandatory_draw");
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", x.project, 0)
    .withRezzedCorpIceOnServer("r1", x.openToBreaker ? wall : quandary)
    .withCorpCredits(3)
    .withRunnerGripSize(0)
    .withRunnerCredits(0);
  if (!x.noBreaker) {
    RealEngineFixtureBuilder.forState(s).withRunnerProgramInstalled(dwarf);
    s.runner.memoryUsed = CARD_DEFINITIONS_BY_ID[dwarf]!.memoryCost!;
  }
  // Use distinct physical copies even when HQ and a remote share a definition.
  function take(id: number) {
    const pos = s.corp.rd.findIndex(
      (c) => s.cardInstances[c]!.definitionId === id,
    );
    assert(pos >= 0);
    return s.corp.rd.splice(pos, 1)[0]!;
  }
  const hq = take(x.hq),
    ice = take(wall);
  s.corp.hq.push(hq);
  s.cardInstances[hq]!.zone = { side: "corp", zone: "hq" };
  s.corp.servers.find((site) => site.id === "hq")!.ice.push(ice);
  s.cardInstances[ice]!.zone = {
    side: "corp",
    zone: "serverIce",
    serverId: "hq",
  };
  const first = s.corp.servers.find((site) => site.id === "r1")!.root[0]!;
  const projects = [first];
  if (x.second) {
    assert.equal(x.project, takeover);
    RealEngineFixtureBuilder.forState(s).withCorpRemoteRoot("r2", marine, 0);
    const inner = take(x.breakSecond ? wall : quandary);
    const site = s.corp.servers.find((site) => site.id === "r2")!;
    site.ice.push(inner);
    Object.assign(s.cardInstances[inner]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverIce", serverId: "r2" },
    });
    projects.push(site.root[0]!);
  }
  if (x.protectedRd) {
    const rdIce = take(quandary);
    s.corp.servers.find((site) => site.id === "rd")!.ice.push(rdIce);
    Object.assign(s.cardInstances[rdIce]!, {
      faceup: true,
      rezzed: true,
      zone: { side: "corp", zone: "serverIce", serverId: "rd" },
    });
  }
  for (const side of ["corp", "runner"] as const) {
    const points = x[side] ?? 0;
    const ids = {
      0: [],
      3: [war],
      4: [tycho],
      5: [tycho, takeover],
      6: [tycho, 405],
    }[points];
    for (const id of ids) {
      const c = take(id);
      s[side].scoreArea.push(c);
      Object.assign(s.cardInstances[c]!, {
        controller: side,
        zone: { side, zone: "scoreArea" },
        faceup: true,
        rezzed: true,
      });
    }
    assert.equal(getPlayerView(s, side).own.agendaPoints, points);
  }
  // Hold unrelated draws fixed. Neither decision input includes this order.
  const draws = Array.from({ length: 6 }, () => take(wall));
  s.corp.rd.unshift(...draws);
  assert.deepEqual(validateGameState(s).errors, []);
  if (x.debt)
    s.actionEconomy = {
      ...s.actionEconomy,
      corpCreditForfeitDebt: { remaining: x.debt },
    };
  s = step(s, "corp", "end_turn");
  s.runner.clicks = 1;
  assert.deepEqual(validateGameState(s).errors, []);
  s = step(s, "runner", "start_run", undefined, "hq");
  assert.equal(s.runner.clicks, 0);
  return { s, projects, hq };
}

function input(s: GameState, side: Side) {
  const deck = side === "corp" ? corpDeck : runnerDeck;
  return buildAiDecisionInput(s, side, {
    difficulty: "hard",
    ownDeckSnapshot: {
      deckSnapshotId: deck.id,
      side,
      cards: deck.cards.map(({ id, quantity }) => ({ cardId: id, quantity })),
    },
  });
}

function resolveRun(state: GameState) {
  let s = state;
  for (let i = 0; i < 16 && s.run && !s.winner; i++) {
    const actions = getLegalActions(s, "runner");
    const a =
      actions.find((a) => a.type === "break_subroutine") ??
      actions.find((a) => a.type === "steal_agenda") ??
      actions.find((a) => a.type === "access_card") ??
      actions.find((a) => a.type === "continue_run");
    assert(a, s.timingPoint);
    s = apply(s, a);
  }
  assert(!s.run || s.winner);
  return s;
}

// Advance in the same order. Only take income if another advance needs it.
// Stop at the last available advancement/score or once the projects are gone.
function develop(state: GameState, projects: string[]) {
  let s = step(state, "corp", "mandatory_draw");
  for (let i = 0; i < 8 && !s.winner; i++) {
    const project = projects.find((id) =>
      s.corp.servers.some((site) => site.root.includes(id)),
    );
    if (!project) return s;
    const actions = getLegalActions(s, "corp");
    const a =
      actions.find((a) => a.source === project && a.type === "score_agenda") ??
      actions.find((a) => a.source === project && a.type === "advance_card") ??
      actions.find((a) => a.type === "gain_credit");
    if (!a) {
      assert.equal(s.corp.clicks, 0);
      return s;
    }
    s = apply(s, a);
  }
  assert(s.winner);
  return s;
}

// No transfer of decisions, memory or hidden cards between counterfactuals.
type Mode =
  | "attack"
  | "runner"
  | "both"
  | "return"
  | "reverse"
  | "afterFirst"
  | "firstClick";
function freeStep(
  s: GameState,
  runs: string[],
  actions: string[],
  trial?: CorpScoreContinuation,
) {
  const { side } = selectAiDecisionSideForState(s);
  assert(side, s.timingPoint);
  const view = input(s, side);
  const review = trial?.prepare(view);
  const decision = chooseAiAction(view, {
    ...simulationEngineRuntimeOptions(s),
    ...(review ? { corpScoreReview: review } : {}),
  });
  assert(!decision.fallbackUsed && !decision.timeoutUsed);
  const offer = view.legalActions.find((a) => a.actionId === decision.actionId);
  assert(offer);
  if (offer.type === "start_run") runs.push(String(offer.payload?.serverId));
  const result =
    !decision.selectionKind || decision.selectionKind === "direct"
      ? applyAction(s, {
          matchId: s.matchId,
          side,
          actionId: offer.actionId,
          clientKnownStateVersion: offer.expiresAtStateVersion,
          ...(decision.selectedChoices
            ? { selectedChoices: decision.selectedChoices }
            : {}),
        })
      : applySimulationEngineSelection(s, decision, "race-" + s.stateVersion);
  assert(result?.ok, s.timingPoint);
  trial?.applied(
    view,
    offer,
    (decision.selectionKind ?? "direct") === "direct",
    review,
  );
  const s2 = result.state;
  assert.equal(result.stateHash, hashState(s2));
  assert.deepEqual(validateGameState(s2).errors, []);
  if (side === "corp") {
    const plan = decision.decisionDebug?.planFirstDecision;
    if (
      review &&
      (offer.type === "advance_card" || offer.type === "score_agenda")
    ) {
      assert.equal(plan?.selectedPlan?.moduleId, "corp.score_agenda");
      assert.equal(
        plan?.selectedStep?.planInstanceId,
        plan?.leafExecutorInstanceId,
      );
      assert.equal(plan?.route?.planInstanceId, plan?.leafExecutorInstanceId);
      assert.equal(plan?.route?.stepId, plan?.selectedStep?.stepId);
      assert.equal(plan?.route?.stateVersion, s.stateVersion);
      assert.equal(plan?.route?.actionId, offer.actionId);
      assert.equal(offer.expiresAtStateVersion, s.stateVersion);
    }
    const id = offer.source;
    const zone = id ? s2.cardInstances[id]?.zone : undefined;
    const site = zone && "serverId" in zone ? zone.serverId : undefined;
    actions.push(
      [
        offer.type,
        site ?? offer.payload?.serverId,
        id && s.cardInstances[id]?.definitionId,
        plan?.selectedPlan?.moduleId,
      ]
        .filter(Boolean)
        .join("/"),
    );
  }
  return s2;
}
function freeUntil(
  state: GameState,
  runs: string[],
  actions: string[],
  until: "runner_action.main" | "corp_draw.mandatory_draw",
  trial?: CorpScoreContinuation,
) {
  let s = state;
  for (let i = 0; i < 60 && !s.winner && s.timingPoint !== until; i++)
    s = freeStep(s, runs, actions, trial);
  assert(s.winner || s.timingPoint === until);
  return s;
}

function snapshot(s: GameState, projects: string[]) {
  return {
    corp: getPlayerView(s, "corp").own.agendaPoints,
    runner: getPlayerView(s, "runner").own.agendaPoints,
    cash: s.corp.credits,
    clicks: s.corp.clicks,
    winner: s.winner,
    sites: projects.map((id) =>
      s.corp.scoreArea.includes(id)
        ? "scored"
        : s.runner.scoreArea.includes(id)
          ? "stolen"
          : "installed",
    ),
  };
}
type Start = ReturnType<typeof start>;
function play({ s: initial, projects, hq }: Start, pay: boolean, mode: Mode) {
  try {
    let s = resolveRun(step(initial, "corp", pay ? "rez_ice" : "decline_rez"));
    assert.equal(s.runner.scoreArea.includes(hq), !pay);
    assert.equal(s.corp.credits, pay ? 2 : 3);
    const runs: string[] = [],
      actions: string[] = [];
    const order = mode === "reverse" ? [...projects].reverse() : projects;
    const freeCorp = mode === "both" || mode === "firstClick";
    const corpTurn = (state: GameState, second = false) => {
      if (!freeCorp && !(second && mode === "afterFirst"))
        return develop(state, order);
      if (!second && mode === "firstClick") {
        // This intervention binds only one legal action after the mandatory draw.
        const draw = step(state, "corp", "mandatory_draw");
        state = step(draw, "corp", "advance_card", projects[0]!);
        actions.push("forced-first-advance");
      }
      return freeUntil(state, runs, actions, "runner_action.main");
    };
    if (!s.winner) s = corpTurn(step(s, "runner", "end_turn"));
    const first = snapshot(s, projects);
    if (!s.winner) {
      if (!freeCorp) s = step(s, "corp", "end_turn");
      if (mode === "runner" || freeCorp || mode === "afterFirst")
        s = freeUntil(s, runs, actions, "corp_draw.mandatory_draw");
      else {
        // Use the same public targeting rule on both boards. The HQ stress
        // test funds two runs even if the first access missed the agenda.
        const target =
          mode === "return"
            ? "hq"
            : getPlayerView(s, "runner").servers.find(
                (site) =>
                  (site.id === "r1" || site.id === "r2") && site.root.length,
              )?.id;
        const attempts = mode === "return" ? 2 : 1;
        for (let i = 0; target && i < attempts && !s.winner; i++) {
          runs.push(target);
          s = step(s, "runner", "gain_credit");
          s = step(s, "runner", "start_run", undefined, target);
          if (getLegalActions(s, "corp").some((a) => a.type === "rez_ice"))
            s = freeStep(s, runs, actions);
          s = resolveRun(s);
        }
        if (!s.winner) s = step(s, "runner", "end_turn");
      }
      if (!s.winner) s = corpTurn(s, true);
    }
    checkReplay(initial, s);
    return {
      finalHash: hashState(s),
      first,
      runs,
      actions,
      end: snapshot(s, projects),
      hqHeld: s.corp.hq.includes(hq),
    };
  } finally {
    releaseAiMatchRuntime(initial.matchId);
  }
}

function compare(x: Scenario, mode: Mode = "attack") {
  const opening = start(x),
    { s } = opening;
  const before = hashState(s),
    view = input(s, "corp");
  const offer = inspectIceOffer(view);
  assert(offer?.status === "compared");
  assert.equal(offer.price, 1);
  assert.equal(
    offer.exposure?.expectedPoints,
    x.hq === tycho ? 4 : x.hq === war ? 3 : 1,
  );
  assert.equal(offer.runnerClicks, 0);
  assert.equal(offer.agendas.find((a) => a.site === "r1")?.timing, "lose_next");
  const choice = (() => {
    try {
      const ai = chooseAiAction(view, simulationEngineRuntimeOptions(s));
      assert(!ai.fallbackUsed && !ai.timeoutUsed);
      const action = view.legalActions.find((a) => a.actionId === ai.actionId);
      assert(action);
      return action.type;
    } finally {
      releaseAiMatchRuntime(s.matchId);
    }
  })();
  assert.equal(hashState(s), before);
  const rez = play(opening, true, mode);
  assert.equal(hashState(s), before);
  const pass = play(opening, false, mode);
  assert.equal(hashState(s), before);
  console.log(
    JSON.stringify({
      x,
      mode,
      before,
      choice,
      exposure: offer.exposure,
      rez,
      pass,
    }),
  );
  return { choice, rez, pass, before };
}

test("early income alone does not add another point by the same deadline", () => {
  const { rez, pass } = compare({ hq: tycho, project: takeover });
  assert.equal(pass.first.cash, 5);
  assert.equal(rez.first.corp, 0);
  assert.equal(pass.first.corp, 1);
  assert.equal(rez.end.corp, pass.end.corp);
  assert.equal(rez.end.runner, 0);
  assert.equal(pass.end.runner, 4);
  assert.equal(pass.end.cash, rez.end.cash);
  assert.equal(pass.end.clicks, rez.end.clicks + 1);
});
test("a visible breaker can convert a delayed two-point agenda into a loss", () => {
  for (const openToBreaker of [false, true]) {
    const { rez, pass } = compare({
      hq: takeover,
      project: marine,
      runner: 5,
      ...(openToBreaker ? { openToBreaker: true } : {}),
    });
    assert.equal(pass.end.runner, 6);
    assert.equal(pass.end.corp, 2);
    assert.equal(rez.end.winner, openToBreaker ? "runner" : null);
  }
});
// No one can win from these agendas. Compare score differences on a common
// horizon, including the points the Runner could take from the delayed site.
for (const [hq, project, swing] of [
  [takeover, marine, 3],
  [war, marine, 1],
  [tycho, marine, 0],
  [tycho, takeover, -2],
] as const) {
  test("nonterminal race: HQ " + hq + ", exposed remote " + project, () => {
    const x = { hq, project, openToBreaker: true } as const;
    const { rez, pass, before } = compare(x);
    assert.deepEqual(rez.end.sites, ["stolen"]);
    assert.deepEqual(pass.end.sites, ["scored"]);
    assert.equal(
      pass.end.corp - pass.end.runner - (rez.end.corp - rez.end.runner),
      swing,
    );
    assert(!pass.end.winner && !rez.end.winner);
    const independent = compare(x, "runner");
    assert.equal(independent.before, before);
  });
}

test("a premature concession loses before the winning Corp turn", () => {
  for (const runner of [0, 3] as const) {
    const { choice, rez, pass } = compare({
      hq: tycho,
      project: takeover,
      corp: 6,
      ...(runner ? { runner } : {}),
    });
    assert.equal(choice, runner ? "rez_ice" : "decline_rez");
    assert.equal(pass.first.winner, runner ? "runner" : "corp");
    assert.equal(rez.end.winner, "corp");
  }
});
test("the first payout funds all three advances of the next project", () => {
  const x = { hq: tycho, project: takeover, second: true, corp: 4 } as const;
  const { rez, pass, before } = compare(x);
  const reverse = compare(x, "reverse");
  assert.equal(reverse.before, before);
  assert.equal(reverse.pass.first.cash, 0);
  assert.equal(reverse.pass.end.corp, 6);
  assert.equal(reverse.pass.end.winner, null);
  assert.equal(pass.end.winner, "corp");
  assert.equal(rez.end.winner, null);
  assert.equal(rez.end.corp, 5);
});

for (const x of [
  { hq: tycho, project: takeover },
  { hq: takeover, project: marine, runner: 5 },
  { hq: takeover, project: marine, runner: 5, openToBreaker: true },
  { hq: tycho, project: takeover, second: true, corp: 4 },
] as const)
  for (const mode of ["runner", "both"] as const)
    test("free " + mode + " after HQ " + JSON.stringify(x), () => {
      compare(x, mode);
    });

test("repeat HQ runs test the durability of the denied access", () => {
  for (const noBreaker of [false, true]) {
    const { rez, pass } = compare(
      {
        hq: tycho,
        project: takeover,
        ...(noBreaker ? { noBreaker: true } : {}),
      },
      "return",
    );
    assert.equal(pass.end.runner, 4);
    assert.equal(rez.end.runner, noBreaker ? 0 : 4);
  }
});

test("release the second score with only the first turn fixed", () => {
  const { pass, rez } = compare(
    { hq: tycho, project: takeover, second: true, corp: 4 },
    "afterFirst",
  );
  assert.equal(pass.end.winner, "corp");
  assert.equal(rez.end.winner, null);
});
test("move a Quandary from the deck to R&D before free play", () => {
  compare({ hq: tycho, project: takeover, protectedRd: true }, "both");
  compare(
    { hq: tycho, project: takeover, second: true, corp: 4, protectedRd: true },
    "both",
  );
});

test("isolate just the first advancement before releasing the Corp", () => {
  compare({ hq: tycho, project: takeover }, "firstClick");
  compare(
    { hq: tycho, project: takeover, second: true, corp: 4 },
    "firstClick",
  );
  compare(
    { hq: tycho, project: takeover, second: true, corp: 4, protectedRd: true },
    "firstClick",
  );
});

// Both controllers act from the initial ICE window on. The observer doesn't
// supply a pass, bind an advance or choose the Runner's target.
function freeRace(
  { s: opening, projects }: Start,
  mode?: CorpScoreTrial["mode"],
) {
  const events: Parameters<CorpScoreTrial["capture"]>[0][] = [];
  const trial = mode
    ? new CorpScoreContinuation({ mode, capture: (e) => events.push(e) })
    : undefined;
  const runs: string[] = [],
    actions: string[] = [];
  try {
    let s = freeUntil(
      opening,
      runs,
      actions,
      "corp_draw.mandatory_draw",
      trial,
    );
    s = freeUntil(s, runs, actions, "runner_action.main", trial);
    const first = snapshot(s, projects);
    s = freeUntil(s, runs, actions, "corp_draw.mandatory_draw", trial);
    s = freeUntil(s, runs, actions, "runner_action.main", trial);
    checkReplay(opening, s);
    return {
      outcome: {
        first,
        end: snapshot(s, projects),
        runs,
        actions,
        hash: hashState(s),
      },
      events,
    };
  } finally {
    releaseAiMatchRuntime(opening.matchId);
  }
}

const sequence = {
  hq: tycho,
  project: takeover,
  second: true,
  corp: 4,
  protectedRd: true,
} as const;
function pairedRace(x: Scenario) {
  const opening = start(x),
    before = hashState(opening.s);
  const baseline = freeRace(opening);
  const observe = freeRace(opening, "observe");
  assert.deepEqual(observe.outcome, baseline.outcome);
  const comparison = freeRace(opening, "compare");
  assert.equal(hashState(opening.s), before);
  return {
    baseline: baseline.outcome,
    observe: observe.events,
    trial: comparison.outcome,
    events: comparison.events,
  };
}
test("continuation: only the net payout first finances the two-turn win", () => {
  const { baseline, trial, events, observe } = pairedRace(sequence);
  assert(
    events.some((e) => e.reason === "opened"),
    "expected a real, voluntary pass",
  );
  assert.equal(events.find((e) => e.reason === "funded_win")?.net, 5);
  assert.equal(observe.find((e) => e.reason === "funded_win")?.cash, 5);
  assert.deepEqual(baseline.first.sites, ["installed", "scored"]);
  assert.equal(baseline.end.corp, 6);
  assert.equal(baseline.end.runner, 4);
  assert.equal(baseline.end.winner, null);
  assert.deepEqual(trial.first.sites, ["scored", "installed"]);
  assert.equal(trial.first.cash, 5);
  assert.equal(trial.end.winner, "corp");
  assert.equal(trial.end.corp, 7);
  assert.equal(trial.end.runner, 4);
  assert.equal(trial.end.cash, 2);
  assert.equal(events.filter((e) => e.reason === "advanced").length, 6);
  assert.equal(events.filter((e) => e.reason === "scored").length, 2);
});
test("continuation: higher-priority R&D defense remains in charge", () => {
  const { protectedRd, ...x } = sequence;
  const { baseline, trial, events } = pairedRace(x);
  assert(events.some((e) => e.reason === "priority"));
  assert.deepEqual(trial, baseline);
  assert(trial.actions.some((a) => a.startsWith("install_card/rd/")));
});
test("continuation: an immediate win is never delayed for income", () => {
  const { baseline, trial, events } = pairedRace({ ...sequence, corp: 5 });
  assert.deepEqual(trial, baseline);
  assert.equal(trial.first.winner, "corp");
  assert.deepEqual(trial.first.sites, ["installed", "scored"]);
  assert(!events.some((e) => e.reason === "funded_win"));
});
test("continuation: a terminal HQ threat that gets stopped opens no plan", () => {
  const { baseline, trial, events } = pairedRace({ ...sequence, runner: 3 });
  assert.deepEqual(trial, baseline);
  assert(trial.actions[0]?.startsWith("rez_ice/"));
  assert.deepEqual(events, []);
});
test("continuation: retained income falls to the actual cash available", () => {
  const { trial, events } = pairedRace({ ...sequence, debt: 2 });
  assert.equal(events.find((e) => e.reason === "funded_win")?.net, 3);
  assert.equal(trial.first.cash, 3);
  assert.equal(trial.end.cash, 0);
  assert.equal(trial.end.winner, "corp");
});
test("continuation: two net credits no longer buy a three-counter victory", () => {
  const { baseline, trial, events } = pairedRace({ ...sequence, debt: 3 });
  assert.deepEqual(trial, baseline);
  assert(events.some((e) => e.reason === "unfunded"));
  assert.equal(trial.end.winner, null);
});
test("continuation: a public breaker can reach the project that must wait", () => {
  const { baseline, trial, events } = pairedRace({
    ...sequence,
    breakSecond: true,
  });
  assert.deepEqual(trial, baseline);
  assert(events.some((e) => e.reason === "protection"));
});
test("continuation: a lone score provides no second use for an early payout", () => {
  const { baseline, trial, events } = pairedRace({
    hq: tycho,
    project: takeover,
    protectedRd: true,
  });
  assert.deepEqual(trial, baseline);
  assert(events.some((e) => e.reason === "scored"));
  assert.equal(trial.first.corp, 1);
  assert.equal(trial.first.runner, 4);
});
