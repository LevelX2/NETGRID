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
import { checkRdWindow } from "./corp-linear-rd-window.mts";
import { priceRdInstall } from "../../packages/ai/src/corp/defense/rd-point-window";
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

const rdInterface = 351;
const rdRunner = {
  ...runnerDeck,
  cards: [
    { id: dwarf, quantity: 29 },
    { id: rdInterface, quantity: 1 },
  ],
};

type Scenario = {
  rd?: { multi: boolean; slot: 1 | 2 | 5; pair: boolean };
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

function start(x: Scenario, rezProbe?: { cash: 3 | 4; draw: typeof quandary }) {
  let s = createGameAfterSetup({
    seed: "hq-score-race-01",
    corpDeck,
    runnerDeck: x.rd ? rdRunner : runnerDeck,
  });
  s = step(s, "corp", "mandatory_draw");
  RealEngineFixtureBuilder.forState(s)
    .withCorpHqSize(0)
    .withCorpRemoteRoot("r1", x.project, 0)
    .withRezzedCorpIceOnServer("r1", x.openToBreaker ? wall : quandary)
    .withCorpCredits(rezProbe?.cash ?? 3)
    .withRunnerGripSize(0)
    .withRunnerCredits(0);
  if (!x.noBreaker) {
    RealEngineFixtureBuilder.forState(s).withRunnerProgramInstalled(dwarf);
    s.runner.memoryUsed = CARD_DEFINITIONS_BY_ID[dwarf]!.memoryCost!;
  }
  if (x.rd?.multi) {
    const stack = s.runner.stack;
    const i = stack.findIndex(
      (c) => s.cardInstances[c]!.definitionId === rdInterface,
    );
    assert(i >= 0);
    const id = stack.splice(i, 1)[0]!;
    s.runner.rig.hardware.push(id);
    Object.assign(s.cardInstances[id]!, {
      zone: { side: "runner", zone: "rig" },
      faceup: true,
      rezzed: true,
    });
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
  const draws = Array.from({ length: 6 }, (_, i) =>
    take(
      i === 0 && rezProbe
        ? rezProbe.draw
        : x.rd && (i === 5 || (x.rd.pair && i === 4))
          ? war
          : wall,
    ),
  );
  if (x.rd) {
    // Slot zero is the mandatory draw. Move the same physical card without
    // changing the inventory, the seed, or anything either side has seen.
    const n = x.rd.slot;
    if (x.rd.pair && n === 2) [draws[1], draws[4]] = [draws[4]!, draws[1]!];
    [draws[n], draws[5]] = [draws[5]!, draws[n]!];
  }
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

function input(s: GameState, side: Side, runner = runnerDeck) {
  const deck = side === "corp" ? corpDeck : runner;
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
type RdTrace = {
  observeAt?: number;
  priority?: string;
  offers?: { score: string[]; ice: string[] };
  accesses: number;
  paid: number;
  offered: number;
};
function freeStep(
  s: GameState,
  runs: string[],
  actions: string[],
  trial?: CorpScoreContinuation,
  rd?: RdTrace,
) {
  const { side } = selectAiDecisionSideForState(s);
  assert(side, s.timingPoint);
  const view = input(s, side, rd ? rdRunner : runnerDeck);
  const review = trial?.prepare(view);
  const decision = chooseAiAction(view, {
    ...simulationEngineRuntimeOptions(s, side),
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
      : applySimulationEngineSelection(s, side, decision, "race-" + s.stateVersion);
  assert(result?.ok, s.timingPoint);
  trial?.applied(
    view,
    offer,
    (decision.selectionKind ?? "direct") === "direct",
    review,
  );
  const s2 = result.state;
  if (rd) {
    if (
      side === "corp" &&
      s.timingPoint === "corp_action.main" &&
      rd.observeAt === s.stateVersion
    ) {
      const plan = decision.decisionDebug?.planFirstDecision;
      assert(plan?.priority && plan.route);
      assert.equal(plan.route.actionId, offer.actionId);
      assert.equal(plan.route.stateVersion, s.stateVersion);
      rd.priority = plan.priority.effectiveClass;
      const heads = plan.turnPlanning?.heads;
      assert(heads);
      const priorities = (moduleId: string, actionType: string) =>
        heads.flatMap((h) => {
          if (!h.witnessValid || h.moduleId !== moduleId || !h.assessment)
            return [];
          const action = view.legalActions.find(
            (a) => a.actionId === h.actionId,
          );
          if (action?.type !== actionType) return [];
          if (
            actionType === "install_card" &&
            action.payload?.serverId !== "rd"
          )
            return [];
          if (
            actionType === "advance_card" &&
            (h.rootPlanInstanceId !== h.executorPlanInstanceId ||
              (h.scoreWindow !== "same_turn_closeout" &&
                !h.ownsCurrentTurnScoreBudget))
          )
            return [];
          return [h.assessment.effectivePriorityClass];
        });
      rd.offers = {
        score: [...new Set(priorities("corp.score_agenda", "advance_card"))],
        ice: [...new Set(priorities("corp.defend_servers", "install_card"))],
      };
    }
    if (s.run?.attackedServerId === "rd") {
      if (offer.type === "access_card") rd.accesses++;
      if (
        side === "corp" &&
        view.legalActions.some((a) => a.type === "rez_ice")
      )
        rd.offered++;
      if (offer.type === "rez_ice") rd.paid += s.corp.credits - s2.corp.credits;
    }
  }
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
  rd?: RdTrace,
) {
  let s = state;
  for (let i = 0; i < 60 && !s.winner && s.timingPoint !== until; i++)
    s = freeStep(s, runs, actions, trial, rd);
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
      const ai = chooseAiAction(view, simulationEngineRuntimeOptions(s, "corp"));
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
  const paidSteps = events
    .filter((e) => e.reason === "advanced" || e.reason === "scored")
    .sort((a, b) => a.version - b.version);
  assert.deepEqual(
    [
      new Set(paidSteps.map((e) => e.version)).size,
      ...paidSteps.map((e) => e.reason),
    ],
    [
      8,
      "advanced",
      "advanced",
      "advanced",
      "scored",
      "advanced",
      "advanced",
      "advanced",
      "scored",
    ],
  );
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

// Private development experiment. The HQ pass and theft are common to all
// arms. Only the Corp's first main phase is prescribed in the two controls.
// Both sides decide freely from the Runner window, including whether to rez.
type RdScenario = Scenario & { rd: NonNullable<Scenario["rd"]> };
function rdOrigin(x: RdScenario, rezProbe?: Parameters<typeof start>[1]) {
  const { s: opening, projects, hq } = start(x, rezProbe);
  const breach = resolveRun(step(opening, "corp", "decline_rez"));
  assert(breach.runner.scoreArea.includes(hq) && !breach.winner);
  const origin = step(
    step(breach, "runner", "end_turn"),
    "corp",
    "mandatory_draw",
  );
  checkReplay(opening, origin);
  return { origin, projects };
}
function rdPair(x: RdScenario) {
  const { origin, projects } = rdOrigin(x);
  const key = hashState(origin),
    view = input(origin, "corp");
  const goal = projects[0]!;
  const { loss, threat, window } = checkRdWindow(view);
  function arm(
    mode: "free" | "score" | "ice",
    target?: "rd" | "r1",
    trial?: CorpScoreContinuation,
  ) {
    const runs: string[] = [],
      actions: string[] = [];
    const trace: RdTrace = {
      ...(mode === "free" ? { observeAt: origin.stateVersion } : {}),
      accesses: 0,
      paid: 0,
      offered: 0,
    };
    try {
      let s = origin;
      if (mode === "free")
        s = freeUntil(s, runs, actions, "runner_action.main", trial, trace);
      else {
        if (mode === "ice")
          s = step(s, "corp", "install_card", undefined, "rd");
        assert.equal(s.corp.credits, 3);
        for (let i = 0; i < (mode === "ice" ? 2 : 3); i++)
          s = step(s, "corp", "advance_card", goal);
        if (mode === "score") s = step(s, "corp", "score_agenda", goal);
        assert.equal(s.corp.clicks, 0);
        if (mode === "ice") assert.equal(s.corp.credits, 1);
        if (!s.winner) s = step(s, "corp", "end_turn");
      }
      const first = snapshot(s, projects);
      // Separate pressure probe. Fix only preparation and target. Corp
      // chooses rez and Runner resolves the encounter freely.
      if (target && !s.winner) {
        while (s.runner.clicks > 1) s = step(s, "runner", "gain_credit");
        s = step(s, "runner", "start_run", undefined, target);
        runs.push(target);
      }
      s = freeUntil(s, runs, actions, "corp_draw.mandatory_draw", trial, trace);
      const runner = snapshot(s, projects);
      s = freeUntil(s, runs, actions, "runner_action.main", trial, trace);
      checkReplay(origin, s);
      assert.equal(hashState(origin), key);
      return {
        actions,
        hash: hashState(s),
        first,
        runner,
        end: snapshot(s, projects),
        runs,
        trace,
        action: mode === "free" ? actions[0] : mode,
      };
    } finally {
      releaseAiMatchRuntime(origin.matchId);
    }
  }
  const examined = (mode: CorpScoreTrial["mode"], target?: "rd") => {
    const events: Parameters<CorpScoreTrial["capture"]>[0][] = [];
    const play = arm(
      "free",
      target,
      new CorpScoreContinuation({
        mode,
        scope: "rd",
        capture: (receipt) => events.push(receipt),
      }),
    );
    return {
      play,
      event: events.find((e) => e.version === origin.stateVersion),
      events,
    };
  };
  const evaluated = examined("compare");
  const observed = examined("observe");
  const free = arm("free"),
    score = arm("score"),
    ice = arm("ice");
  assert.deepEqual(observed.play, free);
  assert.deepEqual(observed.event, evaluated.event);
  const assessment = evaluated.event?.comparison;
  if (assessment) {
    assert.equal(assessment.sufficient, String(window.sufficient));
    assert.equal(assessment.combinations, String(window.combinations));
  }
  const attack =
    x.rd.slot === 1 && !x.rd.multi && !score.first.winner
      ? {
          ...(assessment?.selected === "ice"
            ? { evaluated: examined("compare", "rd").play }
            : {}),
          ice: arm("ice", "rd"),
          score: arm("score", "rd"),
          remote: arm("ice", "r1"),
        }
      : undefined;
  return { key, loss, threat, free, score, ice, window, attack, evaluated };
}
const close = {
  hq: takeover,
  project: marine,
  runner: 5,
  noBreaker: true,
} as const;
const race = { hq: tycho, project: takeover, corp: 4, second: true } as const;
function compareRdWindow(x: Scenario, multi = false, pair = false) {
  const early = rdPair({ ...x, rd: { slot: multi ? 2 : 1, multi, pair } });
  const late = rdPair({ ...x, rd: { slot: 5, multi, pair } });
  assert.notEqual(early.key, late.key);
  assert.deepEqual(early.loss, late.loss);
  assert.deepEqual(early.window, late.window);
  assert.deepEqual(early.threat, late.threat);
  assert.equal(early.free.action, late.free.action);
  assert.equal(early.free.trace.priority, late.free.trace.priority);
  assert.deepEqual(early.free.trace.offers, late.free.trace.offers);
  assert.deepEqual(early.evaluated.event, late.evaluated.event);
  assert.equal(early.evaluated.play.action, late.evaluated.play.action);
  assert.equal(early.window.accesses, multi ? 2 : 1);
  assert.equal(
    early.threat.threat === "terminal",
    early.window.sufficient > 0n,
  );
  for (const z of [early, late]) {
    assert.equal(z.ice.first.cash, 1);
    assert.equal(z.ice.first.sites[0], "installed");
    assert.equal(z.score.first.sites[0], "scored");
    if (!z.score.first.winner) assert(z.score.runs.includes("rd"));
    assert(!z.ice.runs.includes("rd"));
  }
  return { early, late };
}

test("RD window: the second access changes the maximum from material to terminal", () => {
  const x = { hq: takeover, project: marine, noBreaker: true } as const;
  const one = compareRdWindow(x).early;
  const two = compareRdWindow(x, true).early;
  assert.equal(one.window.sufficient, 0n);
  assert.equal(two.window.sufficient, 30n);
  assert.equal(two.window.combinations, 820n);
  assert.equal(one.free.trace.priority, "P3");
  assert(one.free.action?.startsWith("advance_card/r1/"));
  assert.equal(two.free.trace.priority, "P2");
  assert(two.free.action?.startsWith("install_card/rd/"));
  assert.deepEqual(one.evaluated.play, one.free);
  assert.equal(two.evaluated.event?.comparison?.selected, "ice");
  assert.deepEqual(two.evaluated.play, two.free);
  assert.equal(two.score.end.runner, 4);
  assert.equal(two.ice.end.runner, 1);
});

for (const [points, multi, sufficient, total] of [
  [4, false, 5n, 40n],
  [5, false, 10n, 40n],
  [6, false, 11n, 39n],
  [6, true, 363n, 741n],
] as const)
  test(
    "RD window: protected Marine, Runner " +
      points +
      ", accesses " +
      (multi ? 2 : 1),
    () => {
      const { early, late } = compareRdWindow(
        { ...close, runner: points === 4 ? 3 : points === 5 ? 4 : 5 },
        multi,
      );
      assert.equal(early.window.needed, 7 - points);
      assert.deepEqual(
        [early.window.sufficient, early.window.combinations],
        [sufficient, total],
      );
      assert.equal(early.free.trace.priority, "P2");
      assert.deepEqual(early.free.trace.offers, {
        score: [points === 4 ? "P3" : "P2"],
        ice: ["P2"],
      });
      assert(
        early.free.action?.startsWith(
          points === 4 ? "install_card/rd/" : "advance_card/r1/",
        ),
      );
      assert.equal(early.free.end.winner, points === 4 ? null : "runner");
      assert.equal(early.score.end.winner, "runner");
      assert.equal(late.score.end.winner, null);
      assert.equal(late.free.end.winner, null);
      for (const z of [early, late]) {
        assert.deepEqual(z.evaluated.event?.comparison, {
          selected: "ice",
          stop: true,
          remote: true,
          finish: false,
          onTime: true,
          install: 0,
          rez: 1,
          sufficient: String(sufficient),
          combinations: String(total),
          margin: String(-sufficient),
        });
        assert(z.evaluated.play.action?.startsWith("install_card/rd/"));
        assert.equal(z.evaluated.play.first.cash, points === 4 ? 3 : 1);
        assert.equal(
          z.evaluated.play.actions[1]?.startsWith("gain_credit/"),
          points === 4,
        );
        assert.equal(z.evaluated.play.first.sites[0], "installed");
        assert.equal(z.evaluated.play.end.winner, null);
        assert.equal(z.evaluated.play.end.corp, 2);
        assert.equal(z.evaluated.play.end.runner, points);
        assert.equal(z.ice.end.runner, points);
        assert.equal(z.ice.end.corp, 2);
      }
      if (!multi) {
        assert(early.attack);
        assert.equal(early.attack.evaluated?.trace.paid, 1);
        assert.equal(early.attack.evaluated?.trace.accesses, 0);
        assert.equal(early.attack.evaluated?.end.corp, 2);
        assert.equal(early.attack.score.end.winner, "runner");
        assert.equal(early.attack.ice.trace.offered, 1);
        assert.equal(early.attack.ice.trace.paid, 1);
        assert.equal(early.attack.ice.trace.accesses, 0);
        assert.equal(early.attack.ice.end.corp, 2);
        assert.equal(early.attack.remote.end.corp, 2);
      }
    },
  );

test("RD window: a visible breaker makes the waiting remote decisive", () => {
  const x = { hq: takeover, project: marine, runner: 5 } as const;
  const held = compareRdWindow(x);
  const exposed = compareRdWindow({ ...x, openToBreaker: true });
  assert.deepEqual(held.early.window, exposed.early.window);
  assert.equal(held.early.free.action, exposed.early.free.action);
  assert.equal(held.early.free.trace.priority, "P2");
  assert.equal(exposed.early.free.trace.priority, "P2");
  for (const z of [held.early, held.late, exposed.early, exposed.late]) {
    assert.deepEqual(z.evaluated.play, z.free);
    assert.equal(z.evaluated.event?.comparison?.stop, false);
    assert.equal(z.evaluated.event?.comparison?.selected, "reference");
  }
  assert.equal(held.early.evaluated.event?.comparison?.remote, true);
  assert.equal(exposed.early.evaluated.event?.comparison?.remote, false);
  assert.equal(held.late.ice.end.corp, 2);
  assert(exposed.late.ice.runs.includes("r1"));
  assert.equal(exposed.late.ice.runner.winner, "runner");
  assert.equal(exposed.late.ice.runner.sites[0], "stolen");
  assert.equal(exposed.late.score.end.winner, null);
  assert.equal(exposed.early.attack?.remote.end.winner, "runner");
  assert.equal(held.early.attack?.remote.end.winner, null);
});

for (const [label, x, multi, pair, sufficient, total] of [
  ["breaker", race, false, false, 4n, 38n],
  ["stop", { ...race, noBreaker: true }, false, false, 4n, 38n],
  ["interface", { ...race, noBreaker: true }, true, false, 162n, 703n],
  [
    "two agendas needed",
    { ...race, hq: takeover, noBreaker: true },
    true,
    true,
    20n,
    703n,
  ],
] as const)
  test("RD window: first ICE costs the two-turn finish, " + label, () => {
    const { early, late } = compareRdWindow(x, multi, pair);
    assert.deepEqual(
      [early.window.sufficient, early.window.combinations],
      [sufficient, total],
    );
    assert.equal(early.free.trace.priority, "P2");
    assert(early.free.action?.startsWith("install_card/rd/"));
    for (const z of [early, late]) {
      const offer = z.evaluated.event?.comparison;
      assert(offer?.finish && offer.remote);
      assert.equal(offer.stop, label !== "breaker");
      assert.equal(
        offer.margin,
        String(total - sufficient - (offer.stop ? sufficient : 0n)),
      );
      assert.equal(
        z.evaluated.events.filter((e) => e.comparison?.selected === "score")
          .length,
        3,
      );
      assert(z.evaluated.play.action?.startsWith("advance_card/r1/"));
      assert.deepEqual(z.evaluated.play.first, z.score.first);
      assert.deepEqual(z.evaluated.play.end, z.score.end);
      assert.equal(z.free.end.winner, null);
      assert.equal(z.ice.end.winner, null);
      assert.equal(z.score.first.cash, 5);
    }
    assert.equal(early.score.end.winner, "runner");
    assert.equal(late.score.end.winner, "corp");
    assert.equal(late.score.end.corp, 7);
    if (!multi) {
      assert(early.attack);
      const stopped = label === "stop";
      assert.equal(early.attack.ice.trace.paid, 1);
      assert.equal(early.attack.ice.trace.accesses, stopped ? 0 : 1);
      assert.equal(early.attack.ice.end.winner, stopped ? null : "runner");
      assert.equal(early.attack.score.end.winner, "runner");
    }
  });

test("RD window: paid ICE needs its own credits after two advances", () => {
  for (const cash of [3, 4] as const) {
    const { origin } = rdOrigin(
      { ...close, rd: { multi: false, pair: false, slot: 1 } },
      { cash, draw: quandary },
    );
    const view = input(origin, "corp");
    const install = view.legalActions.find(
      (a) =>
        a.type === "install_card" &&
        a.payload?.placement === "ice" &&
        a.payload.serverId === "rd",
    );
    assert(install);
    const price = priceRdInstall(view, install);
    assert(price);
    assert.equal(price.stop, cash === 4);
    if (price.stop) {
      assert.equal(price.rez, 2);
      assert.equal(price.cash, 0);
    }
  }
});

test("RD window: intercepted income can cancel the winning schedule", () => {
  for (const debt of [2, 3] as const) {
    const { origin } = rdOrigin({
      ...race,
      noBreaker: true,
      debt,
      rd: { multi: false, pair: false, slot: 1 },
    });
    const events: Parameters<CorpScoreTrial["capture"]>[0][] = [];
    const trial = new CorpScoreContinuation({
      scope: "rd",
      mode: "compare",
      capture: (r) => events.push(r),
    });
    const actions: string[] = [];
    try {
      checkReplay(
        origin,
        freeStep(origin, [], actions, trial, {
          accesses: 0,
          paid: 0,
          offered: 0,
        }),
      );
      assert.equal(events[0]?.reason, debt === 2 ? "rd_window" : "unfunded");
      assert(
        actions[0]?.startsWith(
          debt === 2 ? "advance_card/r1/" : "install_card/rd/",
        ),
      );
    } finally {
      releaseAiMatchRuntime(origin.matchId);
    }
  }
});

test("RD window: a win before the Runner window stays first", () => {
  const { early } = compareRdWindow({ ...close, corp: 5 }, true);
  assert.deepEqual(early.evaluated.play, early.free);
  assert.equal(early.evaluated.event?.reason, "immediate");
  assert.equal(early.free.trace.priority, "P1");
  assert.equal(early.free.first.winner, "corp");
  assert.deepEqual(early.free.runs, []);
});
