import assert from "node:assert/strict";
import { test } from "node:test";
import {
  getLegalActions,
  getPlayerView,
  hashState,
} from "../../packages/engine/src/index.ts";
import type { GameState } from "../../packages/shared/src/index.ts";
import {
  apply,
  checkReplay,
  inputFor,
  remoteStop,
  setup,
  step,
  type Setup,
} from "../../packages/ai/src/corp/defense/score-rez-timing.test-support";
import { chooseAiAction } from "../../packages/ai/src/ai-runtime-public-entrypoints";
import { releaseAiMatchRuntime } from "../../packages/ai/src/runtime/match-runtime-memory";
import { simulationEngineRuntimeOptions } from "../../packages/ai/src/simulation/engine-selection";
import { inspectIceOffer } from "./corp-linear-rez.mts";

function choose(s: GameState, defense = false) {
  const input = inputFor(s);
  const ai = chooseAiAction(input, simulationEngineRuntimeOptions(s, "corp"));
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
  // Compare the bound Defense decision with two independent native continuations.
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
      const { facts, project, ai, pass, rez } = pair({
        cash,
        fresh: true,
        opening: true,
        hq: 4,
      });
      assert.equal(project.claim, 3);
      assert.equal(ai, cash === 3 ? "decline_rez" : "rez_ice");
      assert.deepEqual(facts.admission?.scoreTiming, {
        pass: pass.next ? "next" : "second",
        rez: rez.next ? "next" : "second",
      });
      assert.equal(facts.admission?.required, cash < 3 ? 0 : 3);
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
  const { facts, project, ai, pass, rez } = pair({ cash: 2, debt: 1 });
  assert.equal(project.claim, 2);
  assert.equal(ai, "decline_rez");
  assert.deepEqual(facts.admission?.scoreTiming, {
    pass: "next",
    rez: "second",
  });
  assert.equal(facts.admission?.required, 2);
  assert.equal(project.timing, "lose_next");
  assert.equal(project.rez.effort, 4);
  assert.equal(project.pass.effort, 2);
  assert(pass.next && !rez.next);
});

for (const cash of [1, 2]) {
  test(
    "one withheld credit sets a real second-turn minimum at " +
      cash +
      " credits",
    () => {
      const { s, bound } = setup({
        cash,
        opening: true,
        fresh: true,
        debt: 1,
        hq: 4,
      });
      const facts = inspectIceOffer(inputFor(s));
      assert(facts?.status === "compared");
      const rez = track(s, bound, "rez_ice", false);
      const pass = track(s, bound, "decline_rez", false);
      assert(!rez.next && !pass.next && pass.scored);
      assert.equal(rez.scored, cash === 2);
      assert.equal(facts.admission?.required, 1);
      assert.equal(facts.admission?.preserved, rez.scored);
      assert.deepEqual(facts.admission?.scoreTiming, {
        pass: "second",
        rez: rez.scored ? "second" : "outside",
      });
      try {
        assert.equal(
          choose(s, true).type,
          rez.scored ? "rez_ice" : "decline_rez",
        );
      } finally {
        releaseAiMatchRuntime(s.matchId);
      }
    },
  );
}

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
