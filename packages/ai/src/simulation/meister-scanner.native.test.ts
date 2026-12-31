import { getLegalActions, validateGameState } from "@netgrid/engine";
import type { GameState } from "@netgrid/shared";
import { expect, it } from "vitest";
import { RealEngineFixtureBuilder } from "../evaluation/real-engine-fixture-builder";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import {
  diagnose,
  pairedIce,
  collectContract,
  lethalRdPair,
  projectedWindowRisk,
  projectedRdRisk,
  breakRdLayer,
  scannerDecision,
  playNextCorpTurn,
  finishPreparedScore,
  breakRdWall,
  chooseRunDefense,
  defendRun,
} from "./meister-money-clicks.test-support";

it("checks two lethal single runs immediately after two contract payouts", () => {
  const { start } = pairedIce(13, false, false, 6);
  const pair = lethalRdPair(start);
  let state = play(start, read(start, "corp", "end_turn"));
  state = collectContract(collectContract(state));
  expect(state.runner.credits).toBe(10);
  expect(state.runner.clicks).toBe(2);
  for (const agenda of pair) {
    expect(state.corp.rd[0]).toBe(agenda);
    state = breakRdWall(state);
    state = play(state, read(state, "runner", "access_card"));
    state = play(state, read(state, "runner", "steal_agenda"));
  }
  expect(state.winner).toBe("runner");
  verifyReplay(start, state);
});

it("keeps the outer R&D stop when the cheaper inner ICE is breakable", () => {
  const { start, corridor, scanner } = pairedIce(13, true, true);
  let state = play(start, read(start, "corp", "install_card", corridor, "rd"));
  state = play(state, read(state, "corp", "install_card", scanner, "rd"));
  state = play(state, read(state, "corp", "gain_credit"));
  state = play(state, read(state, "corp", "end_turn"));
  const run = play(state, read(state, "runner", "start_run", undefined, "rd"));
  releaseAiMatchRuntime(start.matchId);
  try {
    const choice = chooseRunDefense(run);
    expect(choice.actionId).toBe(
      read(run, "corp", "rez_ice", scanner).actionId,
    );
    verifyReplay(start, play(run, choice));
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it("prices the same inner R&D stop with or without the outer scanner", () => {
  const { start, corridor, scanner } = pairedIce(13, false, true);
  const one = play(start, read(start, "corp", "install_card", corridor, "rd"));
  const extra = play(one, read(one, "corp", "install_card", scanner, "rd"));
  const both = play(extra, read(extra, "corp", "gain_credit"));
  for (const board of [one, both]) {
    const { rd, risk, ledger } = projectedRdRisk(board);
    expect(rd.accessProbability.numerator).toBe(0);
    expect(risk.jointRezCredits).toBe(9); // Includes five for HQ.
    expect(ledger.get(risk)!.get(corridor)).toBe(4);
    expect(ledger.get(risk)!.has(scanner)).toBe(false);
  }

  // Verify both legal stops and the actual choice from the same board.
  const end = play(both, read(both, "corp", "end_turn"));
  const run = play(end, read(end, "runner", "start_run", undefined, "rd"));
  releaseAiMatchRuntime(start.matchId);
  let inner: GameState;
  try {
    const skip = defendRun(run, scanner, false);
    inner = play(skip, read(skip, "runner", "continue_run"));
    const stopped = defendRun(inner, corridor);
    expect(stopped.corp.credits).toBe(7);
    verifyReplay(start, stopped);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
  for (const [at, id, left] of [
    [run, scanner, 4],
    [inner, corridor, 7],
  ] as const) {
    const rez = play(at, read(at, "corp", "rez_ice", id));
    const stopped = play(rez, read(rez, "runner", "continue_run"));
    expect(stopped.run).toBeUndefined();
    expect(stopped.corp.credits).toBe(left);
    verifyReplay(start, stopped);
  }
});

// Controlled lines, independent of the current ranking and preparation quote.
// The Runner spends three clicks on the visible contract, then runs once.
it.each([
  { cash: 13, runner: 3, scanner: false, cost: 7, win: true },
  { cash: 13, runner: 3, scanner: true, cost: 9, win: false },
  { cash: 13, runner: 4, scanner: true, cost: 10, win: true },
  { cash: 12, runner: 3, scanner: true, cost: 8, win: true },
])("checks the R&D stop after three contract payouts %j", (line) => {
  const { start, corridor, scanner } = pairedIce(
    line.cash,
    true,
    true,
    line.runner,
  );
  const pair = lethalRdPair(start);

  let state = play(start, read(start, "corp", "install_card", corridor, "rd"));
  if (line.scanner)
    state = play(state, read(state, "corp", "install_card", scanner, "rd"));
  for (let i = 0; i < (line.scanner ? 1 : 2); i++)
    state = play(state, read(state, "corp", "gain_credit"));
  if (line.cash < 13) {
    // The full activation bill is one credit short. Never certify a stop
    // using the jointly unaffordable quote. Play out the actual shortfall.
    expect(projectedWindowRisk(state, true).risk).toMatchObject({
      knowledge: "unknown",
      reason: "joint_defense_and_score_budget_unfunded",
    });
  } else {
    const { rd } = projectedRdRisk(state, true);
    expect(rd.accessProbability.numerator > 0).toBe(line.win);
  }
  state = play(state, read(state, "corp", "end_turn"));
  for (let i = 0; i < 3; i++) state = collectContract(state);
  expect(state.runner.credits).toBe(line.runner + 6);
  expect(state.runner.clicks).toBe(1);
  state = play(state, read(state, "runner", "start_run", undefined, "rd"));

  // Activate outside in. At ten credits the scanner leaves too little for the corridor.
  if (line.scanner) {
    state = play(state, read(state, "corp", "rez_ice", scanner));
    state = breakRdLayer(state, 226, 3);
  }
  if (state.corp.credits >= 4) {
    state = play(state, read(state, "corp", "rez_ice", corridor));
    state = breakRdLayer(state, 226, 2);
  } else {
    expect(
      getLegalActions(state, "corp").some((a) => a.type === "rez_ice"),
    ).toBe(false);
    state = play(state, read(state, "corp", "decline_rez"));
    state = play(state, read(state, "runner", "continue_run"));
  }
  state = breakRdLayer(state, 141, 5);
  expect(state.runner.credits).toBe(line.runner + 6 - line.cost);
  if (line.win) {
    for (const action of [
      "access_card",
      "steal_agenda",
      "access_card",
      "steal_agenda",
    ] as const)
      state = play(state, read(state, "runner", action));
    expect(state.winner).toBe("runner");
  } else {
    expect(state.run).toBeUndefined();
    expect(state.winner).toBeNull();
    expect(state.corp.rd.slice(0, 2)).toEqual(pair);
  }
  verifyReplay(start, state);
});

// The exposed HQ needs immediate protection. Behind a second Corridor,
// both the scoring deadline and the value of holding the agenda matter.
it.each([
  { cash: 13, covered: false },
  { cash: 13, covered: true },
  { cash: 16, covered: true },
  { cash: 17, covered: true },
])("compares the free scanner sites before the Runner reply %j", (options) => {
  const { start, fork, scanner } = scannerDecision(options);
  const { summary, state } = diagnose(fork, "Maestro");
  const c = summary.probe.search!.strategicChoice!;
  expect(c.block).toBeNull();
  const { rows } = validateCompetitionPriceReceipt(c);
  const price = (target: string) => {
    const action = summary.legal.find(
      (a) => a.source === scanner && a.target === target,
    )!;
    const row = rows!.find((r) => c.bindings[r.index]?.action === action.id)!;
    expect(row.attack.exposure).toBe(
      options.covered || target === "hq" ? 0 : 3,
    );
    return row;
  };
  const hq = price("hq"),
    fort = price("new_remote"),
    existing = price("r1");
  expect(fort.preparation).toMatchObject({
    status: "known",
    hqSafe: options.covered,
    siteRez: 7,
    unopposed: 2,
    siteOnly: 2,
    deferred: null,
    defended: options.cash === 17 ? 2 : null,
  });
  if (!options.covered) {
    expect(c.selected).toBe(hq.index);
    expect(hq.demand?.price).toBe(3);
    expect(fort.demand?.price).toBe(0);
    expect(hq.total - fort.total).toBe(39 - hq.demand!.price);
  } else {
    expect(existing.preparation).toMatchObject({
      status: "known",
      defended: null,
    });
    if (options.cash === 16) {
      expect(existing.total).toBe(fort.total);
      // Neither location covers all three attacks. Don't invent a winner
      // between equal deadlines just because one spare credit remains.
      expect(fort.preparation).toMatchObject({ margin: -1 });
      expect(c.competition).not.toHaveProperty(
        "tieBreak.method",
        "prepared_fort_deadline",
      );
    } else if (options.cash === 17) {
      expect(c.selected).toBe(fort.index);
      expect(fort.hold).toMatchObject({
        balance: 0,
        credited: 6,
        counted: true,
      });
      expect(existing.hold).toMatchObject({
        balance: -1,
        credited: 0,
        counted: false,
      });
      expect(fort.total - existing.total).toBe(6);
      expect(c.competition).not.toHaveProperty("tieBreak");
      expect(summary.owner).toBe("corp.defend_servers");
      expect(summary.route).toMatchObject({
        actionId: summary.choice,
        planInstanceId: summary.plan,
        stepId: summary.step,
        stateVersion: fork.stateVersion,
      });
      const tampered = structuredClone(c);
      const note = tampered.competition!.rows!.find(
        (r) => r.index === fort.index,
      )!.preparation!;
      if (note.status !== "known") throw Error("missing prepared site");
      note.margin++;
      expect(() => validateCompetitionPriceReceipt(tampered)).toThrow(
        "prepared_fort_tie",
      );
    } else {
      expect(existing.total).toBe(fort.total);
      expect(c.selected).toBe(fort.index);
      expect(c.competition).toMatchObject({
        tieBreak: { method: "prepared_fort_deadline", selected: fort.index },
      });
    }
  }
  verifyReplay(start, state);
});

it.each([
  { trashFirst: false, credits: 7 },
  { trashFirst: true, credits: 7 },
  { trashFirst: true, credits: 6 },
])(
  "checks the price of clearing HQ before the prepared installation %j",
  ({ trashFirst, credits }) => {
    const { start, place, agenda } = scannerDecision({
      reverse: trashFirst,
      runnerCredits: credits,
    });
    const placed = place("new_remote");
    expect(placed.corp.hq).toHaveLength(2);
    expect(
      placed.corp.hq.map((id) => placed.cardInstances[id]!.definitionId).sort(),
    ).toEqual([424, 582]);
    const end = play(placed, read(placed, "corp", "end_turn"));
    let state = collectContract(collectContract(end));
    const wall = start.corp.servers.find((s) => s.id === "hq")!.ice[0]!;
    releaseAiMatchRuntime(start.matchId);
    try {
      state = play(state, read(state, "runner", "start_run", undefined, "hq"));
      const rez = chooseRunDefense(state);
      expect(rez.actionId).toBe(read(state, "corp", "rez_ice", wall).actionId);
      state = breakRdLayer(play(state, rez), 141, 4);
      state = play(state, read(state, "runner", "access_card"));
      if (trashFirst) {
        state = play(state, read(state, "runner", "trash_accessed_card"));
        expect(state.corp.hq).toEqual([agenda]);
        expect(state.runner.credits).toBe(credits - 3);
        expect(state.runner.clicks).toBe(1);
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "hq"),
        );
        state = breakRdLayer(state, 141, 4);
        if (credits === 6) {
          expect(state.run).toBeUndefined();
          expect(state.corp.hq).toEqual([agenda]);
          verifyReplay(start, state);
          return;
        }
        state = play(state, read(state, "runner", "access_card"));
      }
      state = play(state, read(state, "runner", "steal_agenda"));
      expect(state.runner.scoreArea).toContain(agenda);
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);

it("denies the same HQ run with the scanner in front of HQ", () => {
  const { start, place, agenda, scanner } = scannerDecision();
  const hq = place("hq");
  expect(hq.corp.credits).toBe(15);
  const end = play(hq, read(hq, "corp", "end_turn"));
  const ready = collectContract(collectContract(end));
  releaseAiMatchRuntime(start.matchId);
  try {
    const stop = defendRun(
      play(ready, read(ready, "runner", "start_run", undefined, "hq")),
      scanner,
    );
    expect(stop.corp.hq).toContain(agenda);
    expect(stop.corp.credits).toBe(8);
    verifyReplay(start, stop);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

it("keeps a stop against a public successful-run reward at the empty site", () => {
  const { start, scanner, corridor, income } = pairedIce(13, false, true);
  RealEngineFixtureBuilder.forState(start).withRunnerResourceInstalled(378);
  expect(validateGameState(start).errors).toEqual([]);
  let state = play(start, read(start, "corp", "install_card", corridor, "rd"));
  state = play(state, read(state, "corp", "play_operation", income));
  state = play(
    state,
    read(state, "corp", "install_card", scanner, "new_remote"),
  );
  state = play(state, read(state, "corp", "end_turn"));
  const run = play(state, read(state, "runner", "start_run", undefined, "r2"));
  releaseAiMatchRuntime(start.matchId);
  try {
    const stop = defendRun(run, scanner);
    expect(stop.runner.credits).toBe(7);
    verifyReplay(start, stop);
    const skip = play(run, read(run, "corp", "decline_rez"));
    const success = play(skip, read(skip, "runner", "continue_run"));
    expect(success.run).toBeUndefined();
    expect(success.runner.credits).toBe(8);
    verifyReplay(start, success);
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
});

// H decides at the empty server and again after the transfer.
it.each(["pass", "free", "wait_then_defend"] as const)(
  "separates the empty run from the later score (%s)",
  (mode) => {
    const { start, place, scanner, corridor, agenda } = scannerDecision();
    const placed = place("new_remote");
    expect(projectedWindowRisk(placed, false, "r2").risk).toMatchObject({
      knowledge: "known",
      conditionalPointExposure: 3,
      jointRezCredits: 16,
    });
    let state = play(placed, read(placed, "corp", "end_turn"));
    releaseAiMatchRuntime(start.matchId);
    try {
      if (mode !== "pass") {
        state = play(
          state,
          read(state, "runner", "start_run", undefined, "r2"),
        );
        const action = chooseRunDefense(state);
        expect(action.actionId).toBe(
          read(state, "corp", "decline_rez").actionId,
        );
        state = play(state, action);
        state = play(state, read(state, "runner", "continue_run"));
        expect(state.run).toBeUndefined();
        expect(state.runner.clicks).toBe(3);
        expect(state.corp.credits).toBe(16);
        expect(state.corp.hq).toContain(agenda);
      }
      const available = state.corp.credits;
      state = playNextCorpTurn(state);
      expect(state.corp.servers.find((s) => s.id === "r2")!.root).toContain(
        agenda,
      );
      expect(state.cardInstances[agenda]!.advancementCounters).toBe(2);
      if (mode === "wait_then_defend") {
        state = defendRun(
          play(state, read(state, "runner", "start_run", undefined, "rd")),
          corridor,
        );
        state = defendRun(
          play(state, read(state, "runner", "start_run", undefined, "r2")),
          scanner,
        );
      }
      state = finishPreparedScore(state, agenda);
      expect(state.corp.credits).toBe(
        mode === "wait_then_defend" ? 0 : available - 5,
      );
      verifyReplay(start, state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
);
