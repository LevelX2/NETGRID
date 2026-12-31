import { appendFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { getPlayerView } from "@netgrid/engine";
import { expect, it } from "vitest";
import type { GameState } from "@netgrid/shared";
import { restoreAiRuntimeCheckpoint } from "../evaluation/decision-checkpoints/runtime-checkpoint";
import { releaseAiMatchRuntime } from "../runtime/match-runtime-memory";
import { play, read, verifyReplay } from "./corp-fort.test-support";
import { validateCompetitionPriceReceipt } from "./corp-plan-comparison-explanation";
import { meisterOpening } from "./meister-opening.test-support";
import {
  collectContract,
  corp,
  defendRun,
  diagnose,
  passRunnerAndDraw,
  scannerDecision,
  twoProjectFork,
} from "./meister-money-clicks.test-support";

const methods = ["reference", "uniform", "guided"] as const;
type Method = (typeof methods)[number];

// Compare only equal histories. Each branch carries its own actual memory.
// The optional private log includes the prefix hashes and the selected
// bindings, so a later coincident click number cannot re-pair two branches.
function trace(method: Method, start: GameState, test: string) {
  const events: unknown[] = [];
  releaseAiMatchRuntime(start.matchId);
  return {
    next(state: GameState) {
      const result = diagnose(
        state,
        "Maestro",
        corp,
        true,
        true,
        false,
        false,
        undefined,
        method,
      );
      const s = result.summary;
      const c = s.probe.search?.strategicChoice;
      const a = s.legal.find((a) => a.id === s.choice)!;
      const free = !!(
        c &&
        !c.block &&
        c.independentComparison &&
        c.competition?.rows
      );
      const rows = free ? validateCompetitionPriceReceipt(c!).rows : undefined;
      const winner = rows?.find((r) => r.index === c!.selected);
      if (free) expect(c!.bindings[c!.selected]?.action).toBe(a.id);
      if (process.env.MEISTER_PATH_REPORT)
        events.push({
          input: createHash("sha256")
            .update(JSON.stringify(result.input))
            .digest("hex"),
          memory: createHash("sha256")
            .update(JSON.stringify(result.checkpoint))
            .digest("hex"),
          before: s.before,
          choice: s.choice,
          after: s.after,
          name: [a.type, a.definition, a.target],
          owner: s.owner,
          plan: s.plan,
          step: s.step,
          route: s.route,
          free,
          block: c?.block,
          visits: s.observation?.previews.filter(
            (p) => typeof p.visit === "number",
          ).length,
          search: s.observation?.search,
          endings: rows?.map((row) => ({
            action: c!.bindings[row.index]!.action,
            line: c!.bindings[row.index]!.line,
            total: row.total,
            paths: row.endings?.map((e) => {
              const receipt = s.observation?.previews.find(
                (p) => p.visit === e.visit,
              );
              return [e.path, receipt?.followUps, e.total, e.free];
            }),
          })),
        });
      return {
        state: result.state,
        a,
        winner,
        rows,
        input: result.input,
        checkpoint: result.checkpoint,
      };
    },
    finish(state: GameState) {
      verifyReplay(start, state);
      if (process.env.MEISTER_PATH_REPORT)
        appendFileSync(
          process.env.MEISTER_PATH_REPORT,
          JSON.stringify({
            method,
            test,
            events,
            credits: state.corp.credits,
            points: getPlayerView(state, "corp").own.agendaPoints,
            turn: state.turnSerial,
          }) + "\n",
        );
    },
  };
}

it.each(methods)(
  "reaches the funded score after two Runner passes with %s",
  (method) => {
    const start = twoProjectFork();
    const run = trace(method, start, "two_projects");
    try {
      const first = run.next(start);
      expect(first.winner?.schedule).toMatchObject({
        kind: "second",
        access: 0,
        afterSaving: { access: 0 },
        funding: 1,
      });
      const install = run.next(first.state);
      expect(install.a).toMatchObject({
        type: "install_card",
        definition: 424,
      });
      let state = install.state;
      let replies = 0;
      for (let n = 0; n < 12 && !state.corp.scoreArea.length; n++) {
        if (state.activeSide === "runner") {
          replies++;
          state = passRunnerAndDraw(state);
        }
        state = run.next(state).state;
      }
      expect(replies).toBe(2);
      expect(state.corp.scoreArea).toContain(install.a.source);
      expect(state.corp.credits).toBe(13 + 1 - 5);
      run.finish(state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
  60000,
);

// Even before action histories diverge, accepted plans can carry different
// continuations. Compare the next two free choices using H's actual state,
// including the live commitment and execution lease, in every branch.
it("isolates search from the saved plan in the two-project fork", () => {
  const start = twoProjectFork();
  try {
    const baseline = trace("reference", start, "setup");
    const install = baseline.next(start).state;
    const agenda = baseline.next(install);
    const middle = passRunnerAndDraw(baseline.next(agenda.state).state);
    const progress = baseline.next(middle);
    expect(progress.a.type).toBe("gain_credit");
    for (const [test, state, saved] of [
      ["install_from_h", install, agenda],
      ["progress_from_h", middle, progress],
    ] as const) {
      expect(saved.checkpoint?.residentPlanPortfolio).toBeDefined();
      for (const method of methods) {
        const run = trace(method, state, test);
        restoreAiRuntimeCheckpoint(
          saved.input,
          corp.deckSnapshotId,
          saved.checkpoint!,
          {
            preserveLiveCommitment: true,
          },
        );
        const actual = run.next(state);
        expect(actual.input).toEqual(saved.input);
        expect(actual.checkpoint).toEqual(saved.checkpoint);
        if (test === "install_from_h") {
          expect(actual.a.id).toBe(agenda.a.id);
        } else {
          expect(actual.a.type).toBe(
            method === "reference" ? "gain_credit" : "advance_card",
          );
          expect(actual.winner?.total).toBe(8);
          const advance = actual
            .rows!.flatMap((r) => r.endings ?? [])
            .filter((e) => e.path[0] === "advance_card");
          expect(Math.max(...advance.map((e) => e.total))).toBe(
            method === "reference" ? 7 : 8,
          );
          expect(
            advance.some(
              (e) =>
                e.path.join() === "advance_card,advance_card,gain_credit" &&
                e.total === 8,
            ),
          ).toBe(method !== "reference");
        }
        run.finish(actual.state);
      }
    }
  } finally {
    releaseAiMatchRuntime(start.matchId);
  }
}, 90000);

it.each(methods)(
  "stops the actual HQ run with %s after the two controlled payouts",
  (method) => {
    const { fork, scanner, agenda } = scannerDecision();
    const run = trace(method, fork, "hq_stop");
    try {
      const turn = run.next(fork);
      expect(turn.winner?.attack).toMatchObject({ maximum: 0, hq: 0, rd: 0 });
      expect(turn.a).toMatchObject({ source: scanner, target: "hq" });
      const end = play(turn.state, read(turn.state, "corp", "end_turn"));
      const ready = collectContract(collectContract(end));
      const stopped = defendRun(
        play(ready, read(ready, "runner", "start_run", undefined, "hq")),
        scanner,
      );
      expect(stopped.run).toBeUndefined();
      expect(stopped.corp.hq).toContain(agenda);
      expect(stopped.corp.credits).toBe(8);
      run.finish(stopped);
    } finally {
      releaseAiMatchRuntime(fork.matchId);
    }
  },
);

it.each(methods)(
  "compares the free opening at the same end of turn with %s",
  (method) => {
    const start = meisterOpening(45);
    const run = trace(method, start, "opening");
    try {
      let state = start;
      for (let n = 0; n < 6 && state.activeSide === "corp"; n++)
        state = run.next(state).state;
      expect(state.activeSide).toBe("runner");
      expect(state.corp.credits).toBe(method === "reference" ? 8 : 11);
      run.finish(state);
    } finally {
      releaseAiMatchRuntime(start.matchId);
    }
  },
  60000,
);
